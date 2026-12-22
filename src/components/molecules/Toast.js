import React, { useEffect } from "react";

const Toast = ({ message, type = "info", onClose, duration = 3000 }) => {
  useEffect(() => {
    if (duration) {
      const timer = setTimeout(onClose, duration);
      return () => clearTimeout(timer);
    }
  }, [onClose, duration]);

  const icons = {
    success: "✅",
    error: "❌",
    info: "ℹ️",
  };

  const colors = {
    success: "bg-green-50 border-green-200 text-green-800 dark:bg-green-900/30 dark:border-green-800 dark:text-green-300",
    error: "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/30 dark:border-red-800 dark:text-red-300",
    info: "bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300",
  };

  return (
    <div
      role="alert"
      className={`flex items-center justify-between min-w-[260px] max-w-sm p-4 rounded-lg border shadow-lg transition-all duration-300 ${colors[type] || colors.info}`}
    >
      <div className="flex items-center">
        <span className="mr-2">{icons[type]}</span>
        <span className="font-medium">{message}</span>
      </div>
      <button onClick={onClose} className="ml-4 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300">
        ✕
      </button>
    </div>
  );
};

export default Toast;