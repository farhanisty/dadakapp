export async function isLogin(): Promise<any> {
  const token = localStorage.getItem("token")
  if (!token) return false;

  const res = await fetch("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!res.ok) return false;

  const me = await res.json()

  return me;
}
