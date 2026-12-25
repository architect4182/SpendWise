export default function PageHeader({ title, extra = null, onAdd }) {
  return (
    <header>
      <h1>{title}</h1>
      {extra}
      <button type="button" className="p" onClick={() => onAdd()}>
        Add transaction
      </button>
    </header>
  );
}
