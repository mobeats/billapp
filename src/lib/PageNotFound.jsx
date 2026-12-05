import { Link } from 'react-router-dom';

export default function PageNotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="max-w-md w-full text-center space-y-5">
        <h1 className="text-7xl font-light text-slate-300">404</h1>
        <h2 className="text-2xl font-medium text-slate-800">Page Not Found</h2>
        <p className="text-slate-600">Diese Seite wurde nicht gefunden.</p>
        <Link to="/" className="inline-flex px-4 py-2 rounded-md border bg-white">Zur Startseite</Link>
      </div>
    </div>
  );
}
