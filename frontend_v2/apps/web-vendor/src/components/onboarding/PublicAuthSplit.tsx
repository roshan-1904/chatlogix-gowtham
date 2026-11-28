import type { ReactNode } from 'react';
import { onboardingCopy } from './onboardingCopy';

interface PublicAuthSplitProps {
  marketing: ReactNode;
  children: ReactNode;
}

export function PublicAuthSplit({ marketing, children }: PublicAuthSplitProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="relative hidden min-h-screen overflow-hidden border-r border-slate-200/80 bg-gradient-to-br from-[#f4faf7] via-[#f6f9fc] to-[#ebf5f0] px-12 lg:flex lg:w-[60%] lg:flex-col xl:px-16">
        <div
          aria-hidden
          className="clx-ambient-orb absolute -top-24 left-12 h-72 w-72 rounded-full bg-[#68EEB1]/25 blur-3xl"
        />
        <div
          aria-hidden
          className="clx-ambient-orb-delayed absolute -bottom-24 right-10 h-80 w-80 rounded-full bg-[#019D57]/12 blur-3xl"
        />
        <div className="relative z-10 my-auto w-full py-12 clx-page-enter">{marketing}</div>
      </aside>
      <div className="flex flex-1 flex-col justify-center bg-white px-5 py-10 sm:px-10 lg:w-[40%] lg:px-16">
        <div className="mx-auto w-full max-w-md clx-page-enter">{children}</div>
      </div>
    </div>
  );
}

export function PublicAuthLegalNote() {
  const { agree, and, terms, privacy, termsUrl, privacyUrl } = onboardingCopy.signup.legal;

  return (
    <p className="mt-4 text-center text-sm text-gray-600">
      {agree}{' '}
      <a
        href={termsUrl}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-primary-500 hover:opacity-80"
      >
        {terms}
      </a>{' '}
      {and}{' '}
      <a
        href={privacyUrl}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-primary-500 hover:opacity-80"
      >
        {privacy}
      </a>
    </p>
  );
}
