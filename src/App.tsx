import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Footer } from './components/layout/Footer';
import { SiteHeader } from './components/layout/SiteHeader';
import { CartDrawer } from './components/store/CartDrawer';
import { ToastRegion } from './components/ui/Toast';
import { WhatsAppFloat } from './components/ui/WhatsAppFloat';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { CatalogueProvider } from './context/CatalogueContext';
import { SiteSettingsProvider } from './context/SiteSettingsContext';
import { ToastProvider } from './context/ToastContext';
import { WishlistProvider } from './context/WishlistContext';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { AccountPage } from './pages/AccountPage';
import { CartPage } from './pages/CartPage';
import { CategoryPage } from './pages/CategoryPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { FaqPage } from './pages/FaqPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { PolicyPage } from './pages/PolicyPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';
import { WishlistPage } from './pages/WishlistPage';

const ShopAdminPage = lazy(() =>
  import('./pages/ShopAdminPage').then((m) => ({ default: m.ShopAdminPage })),
);

function ScrollToTopAndSpaRecovery() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const redirectPath = window.sessionStorage.getItem('spa-redirect-path');
    if (redirectPath) {
      window.sessionStorage.removeItem('spa-redirect-path');
      navigate(redirectPath, { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <SiteSettingsProvider>
          <CatalogueProvider>
            <WishlistProvider>
              <CartProvider>
                <ScrollToTopAndSpaRecovery />
                <a href="#main-content" className="skip-link">
                  Skip to main content
                </a>
                <SiteHeader />

                <main id="main-content" tabIndex={-1}>
                  <Suspense fallback={<div className="container section">Loading...</div>}>
                    <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/shop" element={<ShopPage />} />
                  <Route path="/category" element={<Navigate to="/shop" replace />} />
                  <Route path="/categories" element={<Navigate to="/shop" replace />} />
                  <Route path="/category/:categorySlug" element={<CategoryPage />} />
                  <Route path="/product" element={<Navigate to="/shop" replace />} />
                  <Route path="/product/:slug" element={<ProductDetailPage />} />
                  <Route path="/wishlist" element={<WishlistPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route
                    path="/checkout"
                    element={
                      <ProtectedRoute>
                        <CheckoutPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/order-confirmation"
                    element={
                      <ProtectedRoute>
                        <OrderConfirmationPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/orders" element={<Navigate to="/account" replace />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/faq" element={<FaqPage />} />
                  <Route path="/policies" element={<PolicyPage />} />
                  <Route path="/policies/:policySlug" element={<PolicyPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<Navigate to="/login" replace />} />
                  <Route
                    path="/account"
                    element={
                      <ProtectedRoute>
                        <AccountPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={['shop_staff', 'admin']}>
                        <ShopAdminPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/manage"
                    element={
                      <ProtectedRoute allowedRoles={['shop_staff', 'admin']}>
                        <Navigate to="/admin" replace />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </Suspense>
                </main>

              <Footer />
              <CartDrawer />
              <WhatsAppFloat />
              <ToastRegion />
            </CartProvider>
          </WishlistProvider>
        </CatalogueProvider>
        </SiteSettingsProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
