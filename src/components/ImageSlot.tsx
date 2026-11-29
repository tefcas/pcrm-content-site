import Image from "next/image";

/**
 * 도식·비주얼 이미지 자리.
 * 기본값은 글자 없는 고객 여정 도식(플레이스홀더)입니다. 실제 도식·화면 예시가 생기면 src 만 교체합니다.
 */
export default function ImageSlot({
  ratio = "4/5",
  label = "이미지",
  src = "/images/tefcas-journey.png",
  className = "",
}: {
  ratio?: string;
  label?: string;
  src?: string;
  className?: string;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-card border border-line bg-card ${className}`}
      style={{ aspectRatio: ratio }}
    >
      <Image
        src={src}
        alt={label}
        fill
        sizes="(min-width: 768px) 50vw, 100vw"
        className="object-cover transition-transform duration-700 hover:scale-[1.03]"
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-canvas/85 to-transparent p-5">
        <span className="font-display text-sm font-bold tracking-[0.08em] text-primary">{label}</span>
      </div>
    </div>
  );
}
