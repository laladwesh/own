import { useRef } from "react";
import styles from "../style";
import { homeSeo } from "../lib/seo";
import { useSeo } from "../lib/useSeo";
import { GlossScope } from "../components/Gloss";
import SectionCodeCollage from "../fullstack/SectionCodeCollage";
import { TopBand, MidBand, BottomBand } from "../fullstack/Bands";
import {
  Hero,
  DeploymentPass,
  About,
  Pipeline,
  Skills,
  Deployments,
  CaseStudies,
  Images,
  Dashboard,
  Releases,
  OpenSource,
  Education,
  Cronjobs,
  Ships,
  Contact,
} from "../components";

const Home = () => {
  useSeo(homeSeo);
  const rootRef = useRef(null);
  return (
  <div ref={rootRef} style={{ position: "relative" }}>
    <SectionCodeCollage rootRef={rootRef} />

    <div className="pt-[80px]">
      <Hero />
    </div>

    <TopBand />

    <main className={`${styles.paddingX} flex justify-center`}>
      <div className={styles.boxWidth}>
        <GlossScope>
          <DeploymentPass />
        </GlossScope>
        <GlossScope>
          <About />
        </GlossScope>
        <GlossScope>
          <Pipeline />
        </GlossScope>
        <GlossScope>
          <Skills />
        </GlossScope>
        <GlossScope>
          <Deployments />
        </GlossScope>
      </div>
    </main>

    <MidBand />

    <main className={`${styles.paddingX} flex justify-center`}>
      <div className={styles.boxWidth}>
        <GlossScope>
          <CaseStudies />
        </GlossScope>
        <GlossScope>
          <Images />
        </GlossScope>
        <GlossScope>
          <Dashboard />
        </GlossScope>
        <GlossScope>
          <Releases />
        </GlossScope>
        <GlossScope>
          <OpenSource />
        </GlossScope>
        <GlossScope>
          <Education />
        </GlossScope>
        <GlossScope>
          <Cronjobs />
        </GlossScope>
        <GlossScope>
          <Ships />
        </GlossScope>
        <GlossScope>
          <Contact />
        </GlossScope>
      </div>
    </main>

    <BottomBand />
  </div>
  );
};

export default Home;
