import { Link } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle';

export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <div className="wrap py-16">
      <h1 tabIndex={-1} className="display text-5xl">Page not found</h1>
      <p className="mt-3 max-w-prose text-muted">This address does not match a page in SENSE.</p>
      <p className="mt-6">
        <Link to="/workspace" className="btn btn-primary no-underline">Go to the workspace</Link>
      </p>
    </div>
  );
}
