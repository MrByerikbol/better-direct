export interface Session {
  accessToken: string;
  expiresAt: number;
  user: { name: string; organizationName: string | null; organizationType: "buyer" | "seller" | null; roles: string[] };
}

export async function signIn(email: string, password: string): Promise<Session> {
  const response = await fetch("/api/core/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (response.status === 401) {
    throw new Error("The email address or password is incorrect.");
  }
  if (!response.ok) {
    throw new Error("Sign-in is unavailable. Please try again.");
  }

  const { accessToken, expiresIn, user } = await response.json();
  if (typeof accessToken !== "string" || !accessToken || typeof user?.name !== "string" ||
      !Array.isArray(user.roles) || !user.roles.every((role: unknown) => typeof role === "string") ||
      (user.organizationName !== null && typeof user.organizationName !== "string") ||
      ![null, "buyer", "seller"].includes(user.organizationType) ||
      !Number.isSafeInteger(expiresIn) || expiresIn <= 0 || expiresIn > 86_400) {
    throw new Error("Sign-in is unavailable. Please try again.");
  }
  return { accessToken, expiresAt: Date.now() + expiresIn * 1000, user };
}
