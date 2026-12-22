import React from "react";
import classNames from "classnames";

const Card = ({ children, className = "", hoverable = false, ...props }) => {
  return (
    <div
      className={classNames(
        "bg-white dark:bg-[#131C2E] rounded-xl shadow-sm p-6 border border-slate-200/80 dark:border-slate-800 transition-all duration-200",
        hoverable &&
          "hover:-translate-y-0.5 hover:shadow-md hover:border-diu-navy/30 dark:hover:border-diu-emerald/40",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export default Card;
