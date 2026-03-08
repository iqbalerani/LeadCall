export default function Button({ children, className = "", ...props }) {
  return (
    <button
      className={`rounded-full border border-blue-400/30 bg-blue-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-400 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

