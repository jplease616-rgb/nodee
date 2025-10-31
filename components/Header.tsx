import React from 'react';
import { ShieldCheckIcon } from './icons';

const Header: React.FC = () => {
  return (
    <header className="bg-gray-900/50 backdrop-blur-sm border-b border-cyan-500/20 p-4 sticky top-0 z-20">
      <div className="container mx-auto flex items-center gap-4">
        <ShieldCheckIcon className="w-8 h-8 text-cyan-400" />
        <h1 className="text-lg md:text-xl font-bold text-white tracking-wider">
          لوحة تحكم أمان إضافات Node.js الأصلية
        </h1>
      </div>
    </header>
  );
};

export default Header;