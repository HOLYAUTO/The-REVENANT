export function ProductPhoto({ src, alt }: { src: string | null; alt: string }) {
  return (
    <div className="shop-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={alt} /> : <span>写真準備中</span>}
    </div>
  );
}
