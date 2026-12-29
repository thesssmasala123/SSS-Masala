import { FileText } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs } from '../components/layout/Breadcrumbs';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { InlineMessage } from '../components/ui/InlineMessage';
import { POLICY_DOCUMENTS } from '../data/content';
import { usePageMeta } from '../hooks/usePageMeta';

export function PolicyPage() {
  const { policySlug } = useParams<{ policySlug?: string }>();
  const policy = policySlug ? POLICY_DOCUMENTS[policySlug] : undefined;

  usePageMeta({
    title: policy ? policy.title : 'Store Policies',
    description:
      policy?.lastUpdatedNote ??
      'Shipping, returns, privacy, and store terms for THE SSS MASALA & KIRANA.',
    canonicalPath: policy ? `/policies/${policySlug}` : '/policies',
  });

  if (!policySlug) {
    return (
      <div className="container section">
        <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Policies' }]} />
        <div className="prose-page">
          <h1>Storefront Policy Templates</h1>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--space-6)' }}>
            Placeholder policy documents prepared for business owner and legal review prior to commercial launch.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {Object.values(POLICY_DOCUMENTS).map((doc) => (
              <Link
                key={doc.slug}
                to={`/policies/${doc.slug}`}
                style={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: 'var(--space-4)',
                  display: 'block',
                }}
              >
                <strong>{doc.title}</strong>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                  {doc.lastUpdatedNote}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!policy) {
    return (
      <div className="container section">
        <Breadcrumbs
          items={[
            { label: 'Home', to: '/' },
            { label: 'Policies', to: '/policies' },
            { label: 'Not Found' },
          ]}
        />
        <EmptyState
          icon={<FileText size={28} />}
          title="Policy page not found"
          description="Choose one of the informational policy templates below."
          actions={<Button to="/policies">View All Policies</Button>}
        />
      </div>
    );
  }

  return (
    <div className="container section">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Policies', to: '/policies' },
          { label: policy.title },
        ]}
      />

      <div className="prose-page">
        <h1>{policy.title}</h1>
        <InlineMessage tone="warning" title="Owner Review Required" className="section">
          {policy.lastUpdatedNote}
        </InlineMessage>

        {policy.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
