import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AuthWrapper from './components/Auth/AuthWrapper';
import Layout from './components/Layout/Layout';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Warehouse from './pages/Warehouse';
import WarehouseEcuador from './pages/WarehouseEcuador';
import Inventory from './pages/Inventory';
import EntryNotes from './pages/EntryNotes';
import ExitNotes from './pages/ExitNotes';
import LocalReceipts from './pages/LocalReceipts';
import PaymentNotes from './pages/PaymentNotes';
import Shipping from './pages/Shipping';
import Accounting from './pages/Accounting';
import BillingDashboard from './pages/BillingDashboard';
import PointOfSale from './pages/PointOfSale';
import StoreEcuador from './pages/StoreEcuador';
import Sellers from './pages/Sellers';
import SellerBalances from './pages/SellerBalances';
import SellerBalanceDetails from './pages/SellerBalanceDetails';
import SellerDetails from './pages/SellerDetails';
import SellerPanel from './pages/SellerPanel';
import SellerDashboard from './pages/SellerDashboard';
import Orders from './pages/Orders';
import AdminChats from './pages/AdminChats';
import AdminConfig from './pages/AdminConfig';
import Settings from './pages/Settings';
import MobileScanner from './pages/MobileScanner';
import PublicStore from './pages/PublicStore';
import CompoundInterest from './pages/CompoundInterest';
import Returns from './pages/Returns';
import Perfumes from './pages/Perfumes';
import Home from './pages/Home';
import Login from './components/Auth/Login';
import CustomerOrders from './pages/CustomerOrders';
import OrderTracking from './pages/OrderTracking';
import AdminStore from './pages/AdminStore';
import StoreEditor from './pages/StoreEditor';
import StoreEditorAccessConfig from './pages/StoreEditorAccessConfig';
import AdvisorPanel from './pages/AdvisorPanel';
import AppMobile from './pages/AppMobile';
import AppEnCamino from './pages/AppEnCamino';
import AppEnCaminoDetalle from './pages/AppEnCaminoDetalle';
import AppBodegaUSA from './pages/AppBodegaUSA';
import AppBodegaEcuador from './pages/AppBodegaEcuador';
import AppProductos from './pages/AppProductos';
import AppVendedorDashboard from './pages/AppVendedorDashboard';
import AppInstallPage from './pages/AppInstallPage';
import AppVilma from './pages/AppVilma';
import AppAnnabel from './pages/AppAnnabel';
import AppMaria from './pages/AppMaria';
import AppYuri from './pages/AppYuri';
import AppLuis from './pages/AppLuis';
import AppRecibirMercaderia from './pages/AppRecibirMercaderia';
import AppTiendaLocal from './pages/AppTiendaLocal';
import PosMobile from './pages/PosMobile';
import PosSalesReport from './pages/PosSalesReport';

import { VibeConfigProvider } from './contexts/VibeConfigContext';
import PdfEditor from './pages/PdfEditor';
import TransferredProducts from './pages/TransferredProducts';

import { CartProvider } from './contexts/CartContext';
import CartPage from './pages/CartPage';
import PWAPrompt from './components/PWAPrompt';
import OrderSuccess from './pages/OrderSuccess';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';
import ReturnsPolicyPage from './pages/ReturnsPolicyPage';
import UserAddresses from './pages/UserAddresses';
// Forzado de re-compilación
import UserProfile from './pages/UserProfile';
import TestEmail from './pages/TestEmail';
import Cata from './pages/Cata';
import MarketplaceV2 from './pages/MarketplaceV2';
import VibeLayout from './components/vibe/VibeLayout';
import VibeMarketplace from './pages/VibeMarketplace';
import VibeLiveShopping from './pages/VibeLiveShopping';
import VibeLiveHost from './pages/VibeLiveHost';
import VibeRoulette from './pages/VibeRoulette';
import VibeInbox from './pages/VibeInbox';
import VibeChatRoom from './pages/VibeChatRoom';
import VibeAR from './pages/VibeAR';
import VibeCoupons from './pages/VibeCoupons';
import VibeFeedPage from './pages/VibeFeedPage';
import VibeRewards from './pages/VibeRewards';
import VibeRedeem from './pages/VibeRedeem';
import VibeReferrals from './pages/VibeReferrals';
import VibeProductDetail from './pages/VibeProductDetail';
import VibeMessages from './pages/VibeMessages';
import VibeCreator from './pages/VibeCreator';
import VibeSeller from './pages/VibeSeller';
import VibeVideoUpload from './pages/VibeVideoUpload';

import OnlineTracker from './components/Layout/OnlineTracker';
import SplashScreen from './components/Layout/SplashScreen';
import { PayPalScriptProvider } from "@paypal/react-paypal-js";
import { Capacitor } from '@capacitor/core';

function MobileRedirect() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Verificar si estamos en una plataforma nativa (Android/iOS)
    if (Capacitor.isNativePlatform()) {
      // Redirigir si estamos en la raíz o si no estamos en una ruta de la app móvil o catálogo
      if (location.pathname === '/' || location.pathname === '' || (!location.pathname.startsWith('/app') && location.pathname !== '/login' && location.pathname !== '/cata')) {
        navigate('/app', { replace: true });
      }
    }
  }, [navigate, location]);

  return null;
}

const paypalOptions = {
  clientId: process.env.REACT_APP_PAYPAL_CLIENT_ID || "AfU-04zHwad560P4nU6LVMd7qnrY41c0TOdA9LUbN_6-lmztaHfxJz1p7-ByIt6-uoqSGr6OcdaO3b3m",
  currency: "USD",
  intent: "capture",
  "disable-funding": "venmo,paylater"
};

// El SDK de PayPal solo se carga en el carrito (único lugar donde se usa)
const CartWithPayPal: React.FC = () => (
  <PayPalScriptProvider options={paypalOptions}>
    <CartPage />
  </PayPalScriptProvider>
);

function App() {
  const isLegalPage = ['/terminos', '/politica', '/devoluciones'].includes(window.location.pathname);
  const [showSplash, setShowSplash] = React.useState(!isLegalPage);

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  return (
    <>
      <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <MobileRedirect />
        <VibeConfigProvider>
          <CartProvider>
            <OnlineTracker /> {/* Tracking de presencia */}
            <PWAPrompt />
            <div className="App">
              <Routes>
                {/* Ruta pública para la página de inicio (tienda en línea) */}
                <Route path="/" element={<Home />} />

                {/* Ruta del Carrito */}
                <Route path="/cart" element={<CartWithPayPal />} />
                <Route path="/order-success" element={<OrderSuccess />} />
                <Route path="/terminos" element={<TermsPage />} />
                <Route path="/politica" element={<PrivacyPage />} />
                <Route path="/devoluciones" element={<ReturnsPolicyPage />} />

                {/* Ruta pública para login */}
                <Route path="/login" element={<Login />} />

                {/* Ruta para pedidos del cliente (requiere login) */}
                <Route path="/my-orders" element={<CustomerOrders />} />
                <Route path="/my-addresses" element={<UserAddresses />} />
                <Route path="/profile" element={<UserProfile />} />

                {/* Ruta para rastreo de pedido */}
                <Route path="/track-order/:orderId" element={<OrderTracking />} />

                {/* Catálogo público */}
                <Route path="/cata" element={<Cata />} />

                {/* Vibe Marketplace Experience */}
                <Route element={<VibeLayout />}>
                  <Route path="/vibe-market" element={<MarketplaceV2 />} />
                  <Route path="/marketplace" element={<VibeMarketplace />} />
                  <Route path="/cart" element={<CartWithPayPal />} />
                  <Route path="/messages" element={<VibeMessages />} />
                  <Route path="/creator" element={<VibeCreator />} />
                  <Route path="/rewards" element={<VibeRewards />} />
                  <Route path="/referrals" element={<VibeReferrals />} />
                  <Route path="/product/:id" element={<VibeProductDetail />} />
                  {/* Seller Affiliate Routes */}
                  <Route path="/seller" element={<VibeSeller />} />
                  <Route path="/seller/upload-video" element={<VibeVideoUpload />} />
                </Route>

                <Route path="/feed" element={<VibeFeedPage />} />
                <Route path="/live" element={<VibeLiveShopping />} />
                <Route path="/vibe-host" element={<VibeLiveHost />} />
                <Route path="/vibe-roulette" element={<VibeRoulette />} />
                <Route path="/inbox" element={<VibeInbox />} />
                <Route path="/chat/:conversationId" element={<VibeChatRoom />} />
                <Route path="/ar/:productId" element={<VibeAR />} />
                <Route path="/coupons" element={<VibeCoupons />} />
                <Route path="/vibe" element={<VibeFeedPage />} />
                <Route path="/redeem" element={<VibeRedeem />} />

                {/* Ruta para App Mobile - sin Layout ni AuthWrapper */}
                <Route path="/app" element={<AppMobile />} />
                <Route path="/app/mobile" element={<AppMobile />} />
                <Route path="/app/en-camino" element={<AppEnCamino />} />
                <Route path="/app/en-camino/:id" element={<AppEnCaminoDetalle />} />
                <Route path="/app/bodega-usa" element={<AppBodegaUSA />} />
                <Route path="/app/bodega-ecuador" element={<AppBodegaEcuador />} />
              <Route path="/warehouse-ecuador2" element={<AppBodegaEcuador />} />
                <Route path="/app/tienda-local" element={<AppTiendaLocal />} />
                <Route path="/app/tienda" element={<AppTiendaLocal />} />
                <Route path="/app/stock-tienda" element={<AppTiendaLocal />} />
                <Route path="/app/productos" element={<AppProductos />} />
                <Route path="/app/vendedor/:id" element={<AppVendedorDashboard />} />
                <Route path="/app/vilma" element={<AppVilma />} />
                <Route path="/app/maria" element={<AppMaria />} />
                <Route path="/app/annabel" element={<AppAnnabel />} />
                <Route path="/app/yuri" element={<AppYuri />} />
                <Route path="/app/luis" element={<AppLuis />} />
                <Route path="/app/recibir" element={<AppRecibirMercaderia />} />

                {/* POS Móvil Web para Asesores y Venta en Tienda Local */}
                <Route path="/posmobil" element={<PosMobile />} />
                <Route path="/pos-mobil" element={<PosMobile />} />
                <Route path="/posmobile" element={<PosMobile />} />

                {/* Landing de instalación de App */}
                <Route path="/instalar-app" element={<AppInstallPage />} />

                {/* Ruta pública para la tienda del vendedor - sin Layout ni AuthWrapper */}
                <Route path="/store/:slug" element={<PublicStore />} />

                <Route path="/pdf" element={<AuthWrapper><PdfEditor /></AuthWrapper>} />

                {/* Rutas protegidas con AuthWrapper y Layout */}
                <Route path="/dashboard" element={<AuthWrapper><Layout><Dashboard /></Layout></AuthWrapper>} />
                <Route path="/products" element={<AuthWrapper><Layout><Products /></Layout></AuthWrapper>} />
                <Route path="/warehouse" element={<AuthWrapper><Layout><Warehouse /></Layout></AuthWrapper>} />
                <Route path="/warehouse-ecuador" element={<Layout><WarehouseEcuador /></Layout>} />
                <Route path="/store-ecuador" element={<AuthWrapper><Layout><StoreEcuador /></Layout></AuthWrapper>} />
                <Route path="/tienda-ecuador" element={<AuthWrapper><Layout><StoreEcuador /></Layout></AuthWrapper>} />
                <Route path="/inventory" element={<AuthWrapper><Layout><Inventory /></Layout></AuthWrapper>} />
                <Route path="/entry-notes" element={<AuthWrapper><Layout><EntryNotes /></Layout></AuthWrapper>} />
                <Route path="/exit-notes" element={<AuthWrapper><Layout><ExitNotes /></Layout></AuthWrapper>} />
                <Route path="/local-receipts" element={<Layout><LocalReceipts /></Layout>} />
                <Route path="/payment-notes" element={<AuthWrapper><Layout><PaymentNotes /></Layout></AuthWrapper>} />
                <Route path="/shipping" element={<AuthWrapper><Layout><Shipping /></Layout></AuthWrapper>} />
                <Route path="/accounting" element={<AuthWrapper><Layout><Accounting /></Layout></AuthWrapper>} />
                <Route path="/billing" element={<AuthWrapper><Layout><BillingDashboard /></Layout></AuthWrapper>} />
                <Route path="/pos-reportes" element={<AuthWrapper><Layout><PosSalesReport /></Layout></AuthWrapper>} />
                <Route path="/pos-ventas" element={<AuthWrapper><Layout><PosSalesReport /></Layout></AuthWrapper>} />
                <Route path="/pos-sales" element={<AuthWrapper><Layout><PosSalesReport /></Layout></AuthWrapper>} />
                <Route path="/pos" element={<AuthWrapper><Layout><PointOfSale /></Layout></AuthWrapper>} />
                <Route path="/point-of-sale" element={<AuthWrapper><Layout><PointOfSale /></Layout></AuthWrapper>} />
                <Route path="/sellers" element={<AuthWrapper><Layout><Sellers /></Layout></AuthWrapper>} />
                <Route path="/sellers/:id" element={<AuthWrapper><Layout><SellerDetails /></Layout></AuthWrapper>} />
                <Route path="/seller-balances" element={<AuthWrapper><Layout><SellerBalances /></Layout></AuthWrapper>} />
                <Route path="/seller-balances/:id" element={<AuthWrapper><Layout><SellerBalanceDetails /></Layout></AuthWrapper>} />
                <Route path="/seller-panel/:id" element={<AuthWrapper><Layout><SellerPanel /></Layout></AuthWrapper>} />
                <Route path="/seller-dashboard/:id" element={<AuthWrapper><Layout><SellerDashboard /></Layout></AuthWrapper>} />
                <Route path="/transferred-products" element={<AuthWrapper><Layout><TransferredProducts /></Layout></AuthWrapper>} />
                <Route path="/orders" element={<AuthWrapper><Layout><Orders /></Layout></AuthWrapper>} />
                <Route path="/compound-interest" element={<AuthWrapper><Layout><CompoundInterest /></Layout></AuthWrapper>} />
                <Route path="/returns" element={<AuthWrapper><Layout><Returns /></Layout></AuthWrapper>} />
                <Route path="/perfumes" element={<AuthWrapper><Layout><Perfumes /></Layout></AuthWrapper>} />
                <Route path="/admin-store" element={<AuthWrapper><Layout><AdminStore /></Layout></AuthWrapper>} />
                {/* Ruta independiente para editor de tienda (sin Layout) */}
                <Route path="/store-editor" element={<AuthWrapper><StoreEditor /></AuthWrapper>} />
                {/* Configuración de acceso al editor (con Layout) */}
                <Route path="/store-editor-access" element={<AuthWrapper><Layout><StoreEditorAccessConfig /></Layout></AuthWrapper>} />
                {/* Ruta para chat de soporte */}
                {/* Ruta para el Panel de Asesor */}
                <Route path="/asesor" element={<AdvisorPanel />} />

                <Route path="/admin/chats" element={<AuthWrapper><Layout><AdminChats /></Layout></AuthWrapper>} />
                <Route path="/super" element={<AdminConfig />} />
                <Route path="/test-email" element={<AuthWrapper><Layout><TestEmail /></Layout></AuthWrapper>} />
                <Route path="/settings" element={<AuthWrapper><Layout><Settings /></Layout></AuthWrapper>} />
                <Route path="/mobile-scanner" element={<AuthWrapper><Layout><MobileScanner /></Layout></AuthWrapper>} />
              </Routes>
              <Toaster
                position="top-right"
                toastOptions={{
                  duration: 4000,
                  style: {
                    background: '#363636',
                    color: '#fff',
                  },
                }}
              />
            </div>
          </CartProvider>
        </VibeConfigProvider>
      </Router>
    </>
  );
}

// v1.0.1 - Redeploy trigger
export default App;
