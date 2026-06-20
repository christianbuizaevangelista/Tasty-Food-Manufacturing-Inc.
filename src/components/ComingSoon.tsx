// Reusable na placeholder para sa mga feature na gagawin pa (Phase 6).
export default function ComingSoon({
  title,
  description,
  icon,
}: {
  title: string;
  description: string;
  icon: string;
}) {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-peanut-900">{title}</h1>
      <div className="card flex flex-col items-center justify-center py-16 text-center">
        <span className="mb-4 text-5xl">{icon}</span>
        <p className="text-lg font-semibold text-peanut-800">Malapit na! 🚧</p>
        <p className="mt-2 max-w-md text-sm text-gray-500">{description}</p>
      </div>
    </div>
  );
}
