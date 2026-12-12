import "./news.css";
import { newsList } from '@/lib/training/news-server';
import { NewsBoard } from "./NewsBoard";

export const metadata = { title: "BNI 코리아 | News — 내셔널 오피스 공지사항" };

export default async function NewsPage() {
  const board=await newsList();
  return (
    <>
      <div className="news-page">
        {/* Board */}
        <section className="wrap" style={{maxWidth:1152, padding: "26px 20px 70px" }} aria-label="교육 소식">
          <NewsBoard key={board.binding} {...board} />
        </section>
      </div>
    </>
  );
}
