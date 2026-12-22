import NavBar from "../components/molecules/NavBar";
import HeroSection from "../components/organisms/HeroSection";
import TopEvents from "../components/organisms/TopEvents";
import ClubsPreview from "../components/organisms/ClubPreview";
import UpcomingEvents from "../components/organisms/UpcommingEvents";
import Footer from "../components/organisms/Footer";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
      <NavBar />
      <main className="flex-1">
        <HeroSection />
        <TopEvents />
        <ClubsPreview />
        <UpcomingEvents />
      </main>
      <Footer />
    </div>
  );
}
