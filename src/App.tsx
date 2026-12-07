import { useEffect } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnnouncementBar } from './components/layout/AnnouncementBar';
import { Footer } from './components/layout/Footer';
import { SiteHeader } from './components/layout/SiteHeader';
import { CartDrawer } from './components/store/CartDrawer';
import { ToastRegion } from './components/ui/Toast';
import { CartProvider } from './context/CartContext';
import { CatalogueProvider } from './context/CatalogueContext';
import { ToastProvider } from './context/ToastContext';
import { WishlistProvider } from './context/WishlistContext';
import { AboutPage } from './pages/AboutPage';
import { CartPage } from './pages/CartPage';
import { CategoryPage } from './pages/CategoryPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { FaqPage } from './pages/FaqPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { PolicyPage } from './pages/PolicyPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopAdminPage } from './pages/ShopAdminPage';
import { ShopPage } from './pages/ShopPage';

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
      <CatalogueProvider>
        <WishlistProvider>
          <CartProvider>
            <ScrollToTopAndSpaRecovery />
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <AnnouncementBar />
            <SiteHeader />

            <main id="main-content" tabIndex={-1}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/shop" element={<ShopPage />} />
                <Route path="/category/:categorySlug" element={<CategoryPage />} />
                <Route path="/product/:slug" element={<ProductDetailPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/faq" element={<FaqPage />} />
                <Route path="/policies" element={<PolicyPage />} />
                <Route path="/policies/:policySlug" element={<PolicyPage />} />
                <Route path="/admin" element={<ShopAdminPage />} />
                <Route path="/manage" element={<ShopAdminPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </main>

            <Footer />
            <CartDrawer />
            <ToastRegion />
          </CartProvider>
        </WishlistProvider>
      </CatalogueProvider>
    </ToastProvider>
  );
}

export default App;
