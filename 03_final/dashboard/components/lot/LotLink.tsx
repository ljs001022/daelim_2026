import Link from "next/link";

export const lotHref = (lotNo: string) => `/dashboard/lots?lot=${encodeURIComponent(lotNo)}`;

// 로트 번호를 누르면 그 로트의 이력으로 간다
export default function LotLink({ lotNo }: { lotNo: string }) {
  return (
    <Link href={lotHref(lotNo)} title={`${lotNo} 추적`} className="hover:text-accent hover:underline">
      {lotNo}
    </Link>
  );
}
