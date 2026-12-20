import { lazy, Suspense, useEffect, useState } from 'react';
import ScrollCanvas from './components/ScrollCanvas';
import Navbar from './components/Navbar';
import HeroHeader from './components/HeroHeader';
import SkillsSection from './components/SkillsSection';
import ExperienceSection from './components/ExperienceSection';
import ProjectsSection from './components/ProjectsSection';
import EducationSection from './components/EducationSection';
import CertificationsSection from './components/CertificationsSection';
import AchievementsSection from './components/AchievementsSection';
import CustomSections from './components/CustomSections';
import Footer from './components/Footer';
import PortfolioSkeleton from './components/PortfolioSkeleton';
import CustomCursor from './components/CustomCursor';
import ThemePicker from './components/ThemePicker';

const ENABLE_RIMLESS_GLASSES = true;
const ENABLE_SECTION_DEVELOPER = true;

const AdminDrawer = lazy(() => import('./components/AdminDrawer'));
const PortfolioAssistant = lazy(() => import('./components/PortfolioAssistant'));
const RimlessGlassesOverlay = lazy(() => import('./components/RimlessGlassesOverlay'));
const SectionDevelopCursor = lazy(() => import('./components/SectionDevelopCursor'));

export default function App() {
  const [portfolio, setPortfolio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminMounted, setAdminMounted] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [aiRefreshKey, setAiRefreshKey] = useState(0);

  const openAdmin = () => {
    setAdminMounted(true);
    setAdminOpen(true);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/portfolio')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load portfolio data');
        return res.json();
      })
      .then((data) => {
        if (active) setPortfolio(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (portfolio?.header?.fullName) {
      document.title = `${portfolio.header.fullName} — Full-Stack Developer`;
    }
  }, [portfolio?.header?.fullName]);

  const hasSkills = Object.values(portfolio?.skills || {}).some(
    (items) => Array.isArray(items) && items.length > 0
  );
  const hasExperience = Boolean(
    portfolio?.experiences && portfolio.experiences.length > 0
  );
  const hasProjects = Boolean(
    portfolio?.projects && portfolio.projects.length > 0
  );
  const rawEducations =
    Array.isArray(portfolio?.educations) && portfolio.educations.length > 0
      ? portfolio.educations
      : portfolio?.education
        ? [portfolio.education]
        : [];
  const hasEducation = rawEducations.some(
    (item) => item && (item.degree || item.college || (item.coreSubjects || []).length > 0)
  );
  const hasCertifications = Boolean(
    portfolio?.certifications && portfolio.certifications.length > 0
  );
  const hasAchievements = Boolean(
    portfolio?.achievements && portfolio.achievements.length > 0
  );

  let sectionCounter = 0;
  const skillsNum = hasSkills ? String(++sectionCounter).padStart(2, '0') : '';
  const experienceNum = hasExperience ? String(++sectionCounter).padStart(2, '0') : '';
  const projectsNum = hasProjects ? String(++sectionCounter).padStart(2, '0') : '';
  const educationNum = hasEducation ? String(++sectionCounter).padStart(2, '0') : '';
  const certificationsNum = hasCertifications ? String(++sectionCounter).padStart(2, '0') : '';
  const achievementsNum = hasAchievements ? String(++sectionCounter).padStart(2, '0') : '';
  const customStartNumber = sectionCounter + 1;
  const customSections = (portfolio?.customSections || []).filter(
    (sec) => sec && Array.isArray(sec.items) && sec.items.length > 0
  );

  return (
    <>
      <div className="scroll-progress-track" aria-hidden="true">
        <div
          className="scroll-progress-fill"
          style={{ width: `${Math.round(scrollProgress * 100)}%` }}
        />
      </div>

      <ScrollCanvas onProgress={setScrollProgress} background={portfolio?.background} />

      <div className="page-shell">
        <Navbar
          fullName={portfolio?.header?.fullName}
          hasSkills={hasSkills}
          hasExperience={hasExperience}
          hasProjects={hasProjects}
          hasEducation={hasEducation}
          hasCertifications={hasCertifications}
          hasAchievements={hasAchievements}
          customSections={customSections}
          onOpenAdmin={openAdmin}
        />

        {error && (
          <div className="container" style={{ paddingTop: '6rem' }}>
            <div className="project-card" style={{ padding: '1.5rem', color: '#fda4af' }}>
              {error}
            </div>
          </div>
        )}

        {loading && !error && <PortfolioSkeleton />}

        {!loading && portfolio && (
          <main>
            <HeroHeader
              header={portfolio.header}
              experiences={portfolio.experiences}
              hasSkills={hasSkills}
              hasProjects={hasProjects}
              hasEducation={hasEducation}
              hasAchievements={hasAchievements}
            />

            <div className="content-sections">
              <SkillsSection skills={portfolio.skills} sectionNumber={skillsNum} />
              <ExperienceSection
                experiences={portfolio.experiences}
                sectionNumber={experienceNum}
              />
              <ProjectsSection
                projects={portfolio.projects}
                sectionNumber={projectsNum}
              />
              <EducationSection
                education={portfolio.education}
                educations={portfolio.educations}
                sectionNumber={educationNum}
              />
              <CertificationsSection
                certifications={portfolio.certifications}
                sectionNumber={certificationsNum}
              />
              <AchievementsSection
                achievements={portfolio.achievements}
                sectionNumber={achievementsNum}
              />
              <CustomSections
                customSections={customSections}
                startNumber={customStartNumber}
              />
            </div>
          </main>
        )}

        {!loading && portfolio && (
          <Footer
            header={portfolio.header}
            hasSkills={hasSkills}
            hasExperience={hasExperience}
            hasProjects={hasProjects}
            hasEducation={hasEducation}
            hasCertifications={hasCertifications}
            hasAchievements={hasAchievements}
            customSections={customSections}
            onOpenAdmin={openAdmin}
          />
        )}
      </div>

      {adminMounted && (
        <Suspense fallback={null}>
          <AdminDrawer
            open={adminOpen}
            portfolio={portfolio}
            onClose={() => setAdminOpen(false)}
            onSaved={(updated) => setPortfolio(updated)}
            onAiSaved={() => setAiRefreshKey((k) => k + 1)}
          />
        </Suspense>
      )}

      {!loading && portfolio && (
        <Suspense fallback={null}>
          <PortfolioAssistant
            portfolio={portfolio}
            aiConfigRefreshKey={aiRefreshKey}
          />
        </Suspense>
      )}

      {ENABLE_RIMLESS_GLASSES &&
        !loading &&
        portfolio &&
        (!portfolio.background?.mode || portfolio.background.mode === 'scroll-frames') && (
          <Suspense fallback={null}>
            <RimlessGlassesOverlay />
          </Suspense>
        )}

      {ENABLE_SECTION_DEVELOPER && !loading && portfolio && (
        <Suspense fallback={null}>
          <SectionDevelopCursor />
        </Suspense>
      )}

      <ThemePicker />
      <CustomCursor />
    </>
  );
}
