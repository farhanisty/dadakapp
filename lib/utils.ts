export function randomGradient() {
  const colors = [
    "from-indigo-500 to-pink-500",
    "from-emerald-500 to-cyan-500",
    "from-orange-500 to-red-500",
    "from-blue-500 to-purple-500",
    "from-yellow-400 to-amber-600",
    "from-fuchsia-500 to-rose-500",
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

export function generateShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].substring(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
