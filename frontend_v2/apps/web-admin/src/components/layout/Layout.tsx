import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { Footer } from './Footer';

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const location = useLocation() as { pathname: string };

  return (
    <div className="min-h-screen flex flex-col clx-app-canvas">
      <Header />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main key={location.pathname} className="flex-1 p-6 clx-page-enter">
          {children}
        </main>
      </div>
      <Footer />
    </div>
  );
}

