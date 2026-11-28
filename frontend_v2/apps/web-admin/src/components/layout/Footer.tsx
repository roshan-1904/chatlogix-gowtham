export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-white/85 backdrop-blur-sm border-t border-slate-200/80 py-3.5 px-6">
      <div className="flex items-center justify-between text-xs sm:text-sm text-slate-500">
        <p className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#019D57]" aria-hidden />
          <span>© {year} ChatLogix. All rights reserved.</span>
        </p>
        <p className="font-medium text-[#0A2540]/70">Version 0.1.0</p>
      </div>
    </footer>
  );
}

