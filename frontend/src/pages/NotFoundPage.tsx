import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="space-y-4 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
        Back to products
      </Link>
    </div>
  );
}
