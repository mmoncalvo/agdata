import { createBrowserRouter, createRoutesFromElements, Navigate, Route } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { RequireAuth } from '@/layouts/RequireAuth';
import { RootLayout } from '@/layouts/RootLayout';
import Account from '@/pages/Account';
import Inventory from '@/pages/Inventory';
import Login from '@/pages/Login';
import NotFound from '@/pages/NotFound';
import Vehicles from '@/pages/Vehicles';

export const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route element={<RootLayout />}>
        <Route index element={<Navigate to="/vehicles" replace />} />
        <Route path="login" element={<Login />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="vehicles" element={<Vehicles />} />
          {/* /data e /insumos son direcciones anteriores, por los enlaces guardados. */}
          <Route path="data" element={<Navigate to="/vehicles" replace />} />
          <Route path="inventario" element={<Inventory />} />
          <Route path="insumos" element={<Navigate to="/inventario" replace />} />
          <Route path="cuenta" element={<Account />} />
        </Route>
      </Route>
    </>,
  ),
);
