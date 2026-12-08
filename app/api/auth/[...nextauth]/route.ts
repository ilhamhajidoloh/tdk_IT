import NextAuth, { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import LineProvider from "next-auth/providers/line";
import FacebookProvider from "next-auth/providers/facebook";
import bcrypt from "bcrypt";
import { createHmac } from "crypto";
import { cookies } from "next/headers";
import pool from "@/app/lib/db";

async function getOAuthLoginScope(): Promise<"super_admin" | "school"> {
  try {
    const cookieStore = await cookies();
    const explicitScope = cookieStore.get("oauth_login_scope")?.value?.trim();
    if (explicitScope === "super_admin") return "super_admin";
    if (explicitScope === "school") return "school";

    const callbackUrl =
      cookieStore.get("__Secure-next-auth.callback-url")?.value ||
      cookieStore.get("next-auth.callback-url")?.value;
    if (callbackUrl) {
      const parsed = new URL(callbackUrl, "http://localhost");
      if (parsed.searchParams.get("superAdminLogin") === "1") {
        return "super_admin";
      }
    }
  } catch {
    // Ignore outside request scope
  }
  return "school";
}

async function getOAuthSchoolParam(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const explicit = cookieStore.get("oauth_school")?.value?.trim();
    if (explicit) return decodeURIComponent(explicit);

    const callbackUrl =
      cookieStore.get("__Secure-next-auth.callback-url")?.value ||
      cookieStore.get("next-auth.callback-url")?.value;
    if (callbackUrl) {
      const parsed = new URL(callbackUrl, "http://localhost");
      const school = parsed.searchParams.get("school")?.trim();
      if (school) return school;
    }
  } catch {
    // Ignore outside request scope
  }
  return null;
}

async function resolveActiveSchoolId(schoolParam: string | null): Promise<string | null> {
  if (!schoolParam) return null;
  const res = await pool.query(
    `SELECT id FROM public.schools
     WHERE is_active = true
       AND (LOWER(subdomain) = LOWER($1) OR id::text = $1)
     LIMIT 1`,
    [schoolParam]
  );
  return res.rows[0]?.id ?? null;
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text", placeholder: "admin" },
        password: { label: "Password", type: "password" },
        school: { label: "School", type: "text" },
        loginScope: { label: "Login Scope", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          throw new Error("กรุณากรอก Username และ Password");
        }

        const isSuperAdminScope = credentials.loginScope === "super_admin";

        try {
          if (isSuperAdminScope) {
            const result = await pool.query(
              `SELECT u.id, u.username, u.password, u.role, u.school_id, u.student_id,
                      u.homeroom_classroom_id, u.subjects, u.email, u.is_clerical,
                      u.is_co_admin, u.admin_permissions, COALESCE(u.status, 'active') AS status
               FROM users u
               WHERE u.username = $1
                 AND u.role = 'super_admin'
               LIMIT 1`,
              [credentials.username]
            );

            const user = result.rows[0];
            if (!user) {
              throw new Error("ไม่พบบัญชีผู้ดูแลระบบสูงสุด (Super Admin) นี้");
            }

            const isPasswordValid = await bcrypt.compare(credentials.password, user.password);
            if (!isPasswordValid) {
              throw new Error("รหัสผ่านไม่ถูกต้อง");
            }

            return {
              id: user.id.toString(),
              name: user.username,
              role: user.role,
              school_id: user.school_id,
              student_id: user.student_id,
              homeroom_classroom_id: user.homeroom_classroom_id,
              subjects: user.subjects,
              email: user.email,
              is_clerical: user.is_clerical,
              is_co_admin: Boolean(user.is_co_admin),
              admin_permissions: user.admin_permissions || null,
            };
          }

          const result = await pool.query(
            `SELECT u.id, u.username, u.password, u.role, u.school_id, u.student_id,
                    u.homeroom_classroom_id, u.subjects, u.email, u.is_clerical,
                    u.is_co_admin, u.admin_permissions, COALESCE(u.status, 'active') AS status
             FROM users u
             WHERE (u.username = $1 OR u.student_id = $1)
               AND u.role <> 'super_admin'
               AND EXISTS (
                 SELECT 1
                 FROM public.schools s
                 WHERE s.id = u.school_id
                   AND s.is_active = true
                   AND (
                     LOWER(s.subdomain) = LOWER(NULLIF($2, ''))
                     OR s.id::text = NULLIF($2, '')
                   )
               )
             LIMIT 1`,
            [credentials.username, credentials.school || "main"]
          );

          const user = result.rows[0];

          if (!user) {
            const superAdminCheck = await pool.query(
              `SELECT 1 FROM users WHERE username = $1 AND role = 'super_admin' LIMIT 1`,
              [credentials.username]
            );
            if (superAdminCheck.rows.length > 0) {
              throw new Error("บัญชี Super Admin กรุณาเข้าสู่ระบบจากหน้าหลัก (Public Home)");
            }
            throw new Error("ไม่พบชื่อผู้ใช้นี้");
          }

          if (user.status === "resigned") {
            throw new Error("บัญชีครูนี้พ้นสภาพการทำงานแล้ว ไม่สามารถเข้าสู่ระบบได้");
          }

          const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

          if (!isPasswordValid) {
            throw new Error("รหัสผ่านไม่ถูกต้อง");
          }

          return {
            id: user.id.toString(),
            name: user.username,
            role: user.role,
            school_id: user.school_id,
            student_id: user.student_id,
            homeroom_classroom_id: user.homeroom_classroom_id,
            subjects: user.subjects,
            email: user.email,
            is_clerical: user.is_clerical,
            is_co_admin: Boolean(user.is_co_admin),
            admin_permissions: user.admin_permissions || null,
          };
          
        } catch (error: any) {
          throw new Error(error.message || "เกิดข้อผิดพลาดในการเข้าสู่ระบบ");
        }
      }
    }),
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    LineProvider({
      clientId: process.env.LINE_CLIENT_ID!,
      clientSecret: process.env.LINE_CLIENT_SECRET!,
      authorization: { params: { scope: "profile openid email" } },
    }),
    FacebookProvider({
      clientId: process.env.FACEBOOK_CLIENT_ID!,
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET!,
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 วัน
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider === "google" || account?.provider === "line" || account?.provider === "facebook") {
        const loginScope = await getOAuthLoginScope();
        const isSuperAdminScope = loginScope === "super_admin";
        const schoolParam = isSuperAdminScope ? null : await getOAuthSchoolParam();
        const schoolQuery = schoolParam ? `school=${encodeURIComponent(schoolParam)}&` : "";
        const errorRedirectBase = isSuperAdminScope ? "/?superAdminLogin=1&" : `/login?${schoolQuery}`;

        if (!profile?.email) {
          return `${errorRedirectBase}error=${encodeURIComponent("บัญชีนี้ไม่มีอีเมล กรุณาผูกอีเมลกับบัญชีก่อน แล้วลองใหม่อีกครั้ง")}`;
        }
        const email = profile.email.toLowerCase().trim();
        const result = await pool.query(
          "SELECT id, role, school_id, COALESCE(status, 'active') AS status FROM users WHERE LOWER(email) = LOWER($1)",
          [email]
        );
        if (result.rows.length === 0) {
          const secret = process.env.NEXTAUTH_SECRET || "fallback-secret";
          const data = `${email}:${account.provider}`;
          const signature = createHmac("sha256", secret).update(data).digest("hex");
          return `${errorRedirectBase}linkEmail=${encodeURIComponent(email)}&provider=${account.provider}&sig=${signature}`;
        }

        if (isSuperAdminScope) {
          const superAdminUser = result.rows.find((u) => u.role === "super_admin");
          if (!superAdminUser) {
            return `${errorRedirectBase}error=${encodeURIComponent("อีเมลนี้ไม่ใช่บัญชี Super Admin")}`;
          }
          return true;
        }

        const targetSchoolId = await resolveActiveSchoolId(schoolParam);
        const matchingUser = result.rows.find(
          (u) => u.role !== "super_admin" && targetSchoolId && u.school_id === targetSchoolId
        );

        if (!matchingUser) {
          if (result.rows.some((u) => u.role === "super_admin")) {
            return `/login?${schoolQuery}error=${encodeURIComponent("บัญชี Super Admin กรุณาเข้าสู่ระบบจากหน้าหลัก (Public Home)")}`;
          }
          if (schoolParam && !targetSchoolId) {
            return `/login?error=${encodeURIComponent("ไม่พบข้อมูลโรงเรียนที่เลือก")}`;
          }
          return `/login?${schoolQuery}error=${encodeURIComponent("อีเมลนี้ผูกกับบัญชีของโรงเรียนอื่น ไม่สามารถเข้าสู่ระบบในโรงเรียนนี้ได้")}`;
        }

        if (matchingUser.role === "teacher" && matchingUser.status === "resigned") {
          return `/login?${schoolQuery}error=${encodeURIComponent("บัญชีครูนี้พ้นสภาพการทำงานแล้ว ไม่สามารถเข้าสู่ระบบได้")}`;
        }
      }
      return true;
    },
    async jwt({ token, user, account, trigger }) {
      if (account?.provider === "google" || account?.provider === "line" || account?.provider === "facebook") {
        const loginScope = await getOAuthLoginScope();
        const isSuperAdminScope = loginScope === "super_admin";
        const result = isSuperAdminScope
          ? await pool.query(
              `SELECT id, username, role, school_id, student_id, homeroom_classroom_id, subjects, email, is_clerical, is_co_admin, admin_permissions
               FROM users
               WHERE LOWER(email) = LOWER($1)
                 AND role = 'super_admin'
               LIMIT 1`,
              [token.email]
            )
          : await (async () => {
              const schoolParam = await getOAuthSchoolParam();
              const targetSchoolId = await resolveActiveSchoolId(schoolParam);
              return pool.query(
                `SELECT id, username, role, school_id, student_id, homeroom_classroom_id, subjects, email, is_clerical, is_co_admin, admin_permissions
                 FROM users
                 WHERE LOWER(email) = LOWER($1)
                   AND role <> 'super_admin'
                   AND ($2::uuid IS NOT NULL AND school_id = $2::uuid)
                 LIMIT 1`,
                [token.email, targetSchoolId]
              );
            })();
        if (result.rows[0]) {
          const u = result.rows[0];
          token.id = u.id.toString();
          token.role = u.role;
          token.school_id = u.school_id;
          token.name = u.username;
          token.student_id = u.student_id;
          token.homeroom_classroom_id = u.homeroom_classroom_id;
          token.subjects = u.subjects;
          token.email = u.email;
          token.is_clerical = u.is_clerical;
          token.is_co_admin = Boolean(u.is_co_admin);
          token.admin_permissions = u.admin_permissions || null;
        }
      } else if (user) {
        token.role = (user as any).role;
        token.id = user.id;
        token.school_id = (user as any).school_id;
        token.student_id = (user as any).student_id;
        token.homeroom_classroom_id = (user as any).homeroom_classroom_id;
        token.subjects = (user as any).subjects;
        token.email = (user as any).email;
        token.is_clerical = (user as any).is_clerical;
        token.is_co_admin = Boolean((user as any).is_co_admin);
        token.admin_permissions = (user as any).admin_permissions || null;
      } else if (token.id) {
        // ดึงข้อมูลล่าสุดจากฐานข้อมูลทุกครั้งที่มีการอ่านเซสชันเพื่อให้ข้อมูลอีเมลและสิทธิ์ซิงค์ตรงกันเสมอ
        const result = await pool.query(
          "SELECT username, role, school_id, student_id, homeroom_classroom_id, subjects, email, is_clerical, is_co_admin, admin_permissions FROM users WHERE id = $1",
          [token.id]
        );
        if (result.rows[0]) {
          const u = result.rows[0];
          token.name = u.username;
          token.role = u.role;
          token.school_id = u.school_id;
          token.student_id = u.student_id;
          token.homeroom_classroom_id = u.homeroom_classroom_id;
          token.subjects = u.subjects;
          token.email = u.email;
          token.is_clerical = u.is_clerical;
          token.is_co_admin = Boolean(u.is_co_admin);
          token.admin_permissions = u.admin_permissions || null;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        (session.user as any).role = token.role;
        (session.user as any).id = token.id;
        (session.user as any).school_id = token.school_id;
        (session.user as any).student_id = token.student_id;
        (session.user as any).homeroom_classroom_id = token.homeroom_classroom_id;
        (session.user as any).subjects = token.subjects;
        (session.user as any).email = token.email ?? null;
        (session.user as any).is_clerical = token.is_clerical;
        (session.user as any).is_co_admin = Boolean(token.is_co_admin);
        (session.user as any).admin_permissions = token.admin_permissions || null;
      }
      return session;
    }
  },
  pages: {
    signIn: '/login',
  },
  secret: process.env.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
