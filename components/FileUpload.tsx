import React, { useState, useCallback } from 'react';
import { UploadIcon } from './icons';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  fileName: string | null;
}

const FileUpload: React.FC<FileUploadProps> = ({ onFileSelect, fileName }) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDrag = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragging(true);
    } else if (e.type === "dragleave") {
      setIsDragging(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      onFileSelect(e.dataTransfer.files[0]);
    }
  }, [onFileSelect]);
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          onFileSelect(e.target.files[0]);
      }
  };

  return (
    <div 
        className={`w-full p-4 rounded-xl transition-colors duration-300 glassmorphic shadow-lg
        ${isDragging ? 'border-2 border-dashed border-cyan-400 bg-cyan-900/30' : 'border-2 border-dashed border-gray-700 hover:border-gray-500'}`}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
    >
        <input type="file" id="file-upload" className="hidden" onChange={handleChange} />
        <label htmlFor="file-upload" className="flex flex-col items-center justify-center text-center cursor-pointer py-8">
            <UploadIcon className="w-10 h-10 text-gray-400 mb-3" />
            <p className="text-base font-semibold text-gray-300">اسحب وأفلت الملف هنا، أو انقر للتحديد</p>
            <p className="text-sm text-gray-500">(.node, .zip, package.json, etc)</p>
            {fileName && (
                <div className="mt-4 bg-gray-700 text-cyan-300 text-sm font-mono py-1 px-3 rounded-full">
                    {fileName}
                </div>
            )}
        </label>
    </div>
  );
};

export default FileUpload;