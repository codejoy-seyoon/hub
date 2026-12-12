import "./news.css";
import { NewsBoard } from "./NewsBoard";

export const metadata = { title: "BNI 코리아 | News — 내셔널 오피스 공지사항" };

export default function NewsPage() {
  return (
    <>
      <link
        href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=swap"
        rel="stylesheet"
      />
      <div className="news-page">
        {/* Board */}
        <section className="wrap" style={{maxWidth:1152, padding: "26px 20px 70px" }} aria-label="교육 소식">
          <NewsBoard />
        </section>
      </div>
    </>
  );
}
