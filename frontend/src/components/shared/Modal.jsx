export default function Modal({ open, onClose, children, className = "", contentClassName = "" }) {
  if (!open) return null;
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-6 backdrop-blur-md ${className}`}
      onClick={onClose}
    >
      <div
        className={`glass-panel w-full max-w-2xl rounded-[32px] p-6 ${contentClassName}`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
