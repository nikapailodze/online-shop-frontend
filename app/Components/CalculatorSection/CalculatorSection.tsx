"use client";

import styles from "./CalculatorSection.module.scss";
import CardComponent from "./CardComponent/CardComponent";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/app/Context/LanguageContext";
import {
  a1cAvgGluMeta,
  diabetesRiskMeta,
  driUsdaMeta,
  fractureWithBmdMeta,
  homaIrMeta,
  metAtpIIIMeta,
} from "@/app/calculators/meta";

// Featured calculators on the home page — real calculators from /calculators
const featured = [diabetesRiskMeta, homaIrMeta, a1cAvgGluMeta, metAtpIIIMeta, fractureWithBmdMeta, driUsdaMeta];

// Georgian titles (same wording as the calculators page)
const kaBySlug: Record<string, { title: string; short: string }> = {
  "diabetes-risk": {
    title: "დიაბეტის რისკის კალკულატორი",
    short: "შეაფასეთ დიაბეტის რისკი სკრინინგული ინსტრუმენტის დახმარებით.",
  },
  "homa-ir": {
    title: "HOMA ფორმულა: ინსულინრეზისტენტობის შეფასება",
    short: "ინსულინრეზისტენტობის შეფასება უზმოზე ინსულინითა და გლუკოზით.",
  },
  "a1c-to-average-glucose": {
    title: "გლიკემიური შეფასება: A1C-დან საშუალო გლუკოზამდე",
    short: "A1C-სა და საშუალო გლუკოზას შორის კონვერსია (mg/dL / mmol/L).",
  },
  "metabolic-syndrome-atp-iii": {
    title: "მეტაბოლური სინდრომის კრიტერიუმები (ATP III)",
    short: "ATP III კრიტერიუმებით მეტაბოლური სინდრომის შეფასება.",
  },
  "fracture-index-with-bmd": {
    title: "მოტეხილობის ინდექსი BMD-ით",
    short: "5-წლიანი მოტეხილობის რისკის შეფასება კლინიკური ფაქტორებით და BMD T-score-ით.",
  },
  "dri-usda": {
    title: "USDA DRI კალკულატორი (მოზრდილები)",
    short: "დღიური ენერგიის, AMDR მაკრო დიაპაზონებისა და წყლის მიზნის შეფასება DRI ფორმულებით.",
  },
};

const CalculatorSection = () => {
  const router = useRouter();
  const { language } = useLanguage();
  const isKa = language === "ka";

  return (
    <div className={styles.calculatorSectionWrapper}>
      <div className={styles.buttonRow}>
        <h3 className={styles.sectionHeading}>
          {isKa ? "ენდოკრინოლოგიური კალკულატორები" : "Endocrinology Calculators"}
        </h3>
        <button className={styles.exploreAllLink} onClick={() => router.push("/calculators")}>
          {isKa ? "ყველა კალკულატორი" : "Explore all calculators"}
        </button>
      </div>

      <div className={styles.cardsContainer}>
        {featured.map((calculator) => {
          const ka = isKa ? kaBySlug[calculator.slug] : undefined;
          return (
            <CardComponent
              key={calculator.slug}
              slug={calculator.slug}
              icon={calculator.icon}
              title={ka?.title ?? calculator.title}
              subTitle={ka?.short ?? calculator.short}
            />
          );
        })}
      </div>
    </div>
  );
};

export default CalculatorSection;
