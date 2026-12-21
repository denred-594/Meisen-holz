import { describe, expect, it } from "vitest";
import { Kiste, T_KisteRowWithRelations } from "./kiste";

function buildSchwartzBodenKiste(input: {
  isVollholz: boolean;
  preis: number;
  dicke?: number;
}) {
  const dicke = input.dicke ?? 23;
  const platte = {
    id: 1,
    typ: input.isVollholz ? "Vollholz" : "OSB",
    breite: 200,
    isVollholz: input.isVollholz,
    varianten: [{ id: 1, holzplatteId: 1, dicke, preis: input.preis }],
  };
  const row = {
    id: 1,
    name: "Test 80x60",
    kistentyp: "schwartz",
    innenLaenge: 800,
    innenBreite: 600,
    innenHoehe: 400,
    gewicht: 0,
    holzBretterID: 1,
    holzBretterBodenID: 1,
    holzBalkenLaengsID: null,
    holzBalkenQuerID: null,
    holzRiegelID: null,
    balkenLaengsAnzahl: 0,
    balkenQuerAnzahl: 0,
    bodenAnzahl: 1,
    seitenriegelAnzahl: 2,
    dickeBretter: dicke,
    dickeBretterBoden: dicke,
    riegelDicke: 23,
    riegelBreite: 80,
    createdAt: null,
    updatedAt: null,
    bretter: platte,
    bretterBoden: platte,
  } as unknown as T_KisteRowWithRelations;

  return Kiste.fromRow(row);
}

describe("Brett-Preisberechnung (Vollholz €/m³ vs. Platte €/m²)", () => {
  it("rechnet Vollholz-Boden 80x60 cm (846x646x23 mm) bei 270 €/m³ korrekt in m³ (3,39 € statt 3,39 Mio. €)", () => {
    const kiste = buildSchwartzBodenKiste({ isVollholz: true, preis: 270, dicke: 23 });
    const boden = kiste.components.find((c) => c.name === "Brett Boden")!;
    expect(boden.masse).toEqual({ laenge: 846, breite: 646, dicke: 23 });
    expect(boden.pricingUnit).toBe("m3");
    expect(boden.basisMenge).toBeCloseTo(0.012569868, 9);
    expect(boden.preisInEurGesamt).toBeCloseTo(3.39386436, 6);
  });

  it("rechnet Platten-Boden 80x60 cm (846x646 mm) bei 4,85 €/m² korrekt in m²", () => {
    const kiste = buildSchwartzBodenKiste({ isVollholz: false, preis: 4.85, dicke: 18 });
    const boden = kiste.components.find((c) => c.name === "Brett Boden")!;
    expect(boden.pricingUnit).toBe("m2");
    expect(boden.basisMenge).toBeCloseTo(0.546516, 6);
    expect(boden.preisInEurGesamt).toBeCloseTo(2.6506026, 6);
  });

  it("mischt bei fehlender Boden-Variante nicht Preis vom Wandmaterial mit Einheit vom Bodenmaterial", () => {
    const wandPlatte = {
      id: 1,
      typ: "OSB",
      breite: 1250,
      isVollholz: false,
      varianten: [{ id: 1, holzplatteId: 1, dicke: 18, preis: 4.85 }],
    };
    const bodenVollholz = {
      id: 2,
      typ: "Vollholz",
      breite: 200,
      isVollholz: true,
      varianten: [{ id: 2, holzplatteId: 2, dicke: 30, preis: 270 }],
    };
    const kiste = Kiste.fromRow({
      id: 1,
      name: "Gemischt",
      kistentyp: "schwartz",
      innenLaenge: 800,
      innenBreite: 600,
      innenHoehe: 400,
      gewicht: 0,
      holzBretterID: 1,
      holzBretterBodenID: 2,
      holzBalkenLaengsID: null,
      holzBalkenQuerID: null,
      holzRiegelID: null,
      balkenLaengsAnzahl: 0,
      balkenQuerAnzahl: 0,
      bodenAnzahl: 1,
      seitenriegelAnzahl: 2,
      dickeBretter: 18,
      dickeBretterBoden: 23, // existiert nicht in bodenVollholz
      riegelDicke: 23,
      riegelBreite: 80,
      createdAt: null,
      updatedAt: null,
      bretter: wandPlatte,
      bretterBoden: bodenVollholz,
    } as unknown as T_KisteRowWithRelations);

    expect(kiste.selectedBrettVarianteBoden).toBeNull();
    const boden = kiste.components.find((c) => c.name === "Brett Boden")!;
    expect(boden.preisInEurGesamt).toBe(0);
  });

  it("zählt Vollholz-Bretter beim Gewicht über Volumen (425 kg/m³) statt Plattenfläche", () => {
    const kiste = buildSchwartzBodenKiste({ isVollholz: true, preis: 270, dicke: 23 });
    expect(kiste.plattenFlaecheM2).toBe(0);
    expect(kiste.massivholzVolumenM3).toBeGreaterThan(0);
    expect(kiste.calculateWeightKg(8)).toBeCloseTo(
      kiste.massivholzVolumenM3 * 425,
      6,
    );
  });
});
