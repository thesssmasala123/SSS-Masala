import { Compass } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { usePageMeta } from '../hooks/usePageMeta';

export function NotFoundPage() {
  usePageMeta({
    title: 'Page Not Found',
    description: 'The requested storefront page could not be found.',
    noIndex: true,
  });

  return (
    <div className="container section">
      <EmptyState
        icon={<Compass size={28} />}
        title="Page not found"
        description="The page you requested does not exist or may have moved in this demonstration storefront."
        actions={
          <>
            <Button to="/">Return Home</Button>
            <Button to="/shop" variant="secondary">
              Browse Shop
            </Button>
          </>
        }
      />
    </div>
  );
}
