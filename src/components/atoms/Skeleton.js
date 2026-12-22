import React from "react";
import classNames from "classnames";

const Skeleton = ({ variant = "line", className = "" }) => {
  if (variant === "line") {
    return (
      <div className={classNames("bg-gray-200 dark:bg-gray-700 rounded h-4 animate-pulse", className)}>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div className={classNames("bg-gray-200 dark:bg-gray-700 rounded-xl shadow-md animate-pulse w-full h-64", className)}>
      </div>
    );
  }

  if (variant === "avatar") {
    return (
      <div className={classNames("bg-gray-200 dark:bg-gray-700 rounded-full h-12 w-12 animate-pulse", className)}>
      </div>
    );
  }

  return <div className={classNames("bg-gray-200 dark:bg-gray-700 animate-pulse", className)}></div>;
};

export default Skeleton;