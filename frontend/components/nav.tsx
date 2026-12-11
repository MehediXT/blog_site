'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { CloseIcon, MenuIcon } from './icons';

export type NavItem = { href: string; label: string };

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PrimaryNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  return (
    <nav className="nav-primary" aria-label={label}>
      {items.map((item) => (
        <Link key={item.href} className="nav-link" href={item.href} aria-current={isActive(pathname, item.href) ? 'page' : undefined}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function MobileMenu({ items, label, footer }: { items: NavItem[]; label: string; footer?: React.ReactNode }) {
  const pathname = usePathname();
  const menuRef = useRef<HTMLDetailsElement>(null);

  // Close the sheet after navigating, and when the user presses Escape.
  useEffect(() => {
    if (menuRef.current) menuRef.current.open = false;
  }, [pathname]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && menuRef.current?.open) menuRef.current.open = false;
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <details className="mobile-menu" ref={menuRef}>
      <summary aria-label={label}>
        <MenuIcon className="mobile-menu-open" size={20} />
        <CloseIcon className="mobile-menu-close" size={20} />
      </summary>
      <nav aria-label={label}>
        {items.map((item) => (
          <Link key={item.href} href={item.href} aria-current={isActive(pathname, item.href) ? 'page' : undefined}>{item.label}</Link>
        ))}
        {footer ? <div className="mobile-menu-footer">{footer}</div> : null}
      </nav>
    </details>
  );
}
