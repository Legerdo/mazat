import { clothArt } from "./cloth-art.mjs";
import fs from "node:fs";

// Cut, rack, display name, fitted block and the three dye channels.
export const uniforms = [
  [
    "Uniform",
    "Tops",
    "Combat uniform shirt",
    "Tops-Henley",
    "7c865e 4e6145 423933",
  ],
  [
    "Rolled",
    "Tops",
    "Rolled-sleeve combat shirt",
    "Tops-Combat",
    "615f4b a68b62 34342e",
  ],
  [
    "Sleeveless",
    "Tops",
    "Sleeveless combat shirt",
    "Tops-Combat",
    "414945 242c2e d7aa65",
  ],
  ["Service", "InnerTop", "Military undershirt", null, "817952"],
  [
    "Shell",
    "Tops",
    "Tactical softshell",
    "Tops-Henley",
    "485a62 29323e e6a05f",
  ],
  ["Fleece", "Tops", "Military fleece", "Tops-Henley", "9a815d 5e523f 363534"],
  [
    "Patrol",
    "Tops",
    "Police uniform shirt",
    "Tops-Polo",
    "384860 202737 ebbb70",
  ],
  ["Aviator", "Onepiece", "Flight suit", "Tops-Oxford", "717761 424e42 e9b975"],
  ["Rain", "Outerwear", "Military rain poncho", null, "baa575 74784c 694934"],
  [
    "Ghillie",
    "Outerwear",
    "Ghillie hood & shoulders",
    null,
    "656945 393f2a a69656",
  ],
  ["OCP", "Tops", "OCP field shirt", "Tops-Henley", "baa575 74784c 694934"],
];

export function draft(cut, leg = false) {
  const art = clothArt(),
    { bar, seam, panel, both, snap, add, svg } = art;
  const patrol = cut === "Patrol",
    battle = cut === "Uniform" || cut === "OCP",
    flight = cut === "Aviator",
    shell = cut === "Shell",
    fleece = cut === "Fleece",
    roll = cut === "Rolled",
    bare = cut === "Sleeveless";
  const stitch = (d) => seam(d, 0.9, 1.19, 1, "2 2");
  function zip(x, y, h, r = 0, w = 1, slider = true) {
    if (shell || fleece || flight) w *= 0.58;
    add(
      '<g transform="translate(' +
        x +
        " " +
        y +
        ") rotate(" +
        r +
        ") scale(" +
        w +
        ' 1)">',
    );
    bar(-7, 0, 14, h, 0.55, 2, 1);
    bar(-4, 0, 8, h, 1.12, 2);
    bar(-2, 0, 4, h, 0.62, 2);
    for (let j = 1; j < h - 2; j += 3) bar(-1.6, j, 3.2, 1.5, 1.68, 2);
    if (!slider) {
      add("</g>");
      return;
    }
    if (shell || fleece || flight) add('<g transform="scale(1 .57)">');
    bar(-5, 2, 10, 12, 0.42, 2, 2);
    bar(-4, 2, 8, 8, 1.27, 2, 1);
    bar(-3, 7, 6, 17, 0.88, 3, 1);
    bar(-1.4, 10, 2.8, 7, 0.51, 2, 1);
    if (shell || fleece || flight) add("</g>");
    add("</g>");
  }
  if (cut === "Rain") {
    // Hardware swatches for the separate eyelets, braided cord and cord lock.
    bar(0, 940, 1024, 84, 0.6, 3);
    bar(90, 940, 150, 84, 0.24, 3);
    bar(300, 940, 160, 84, 1.18, 1);

    seam("M0 561H1024M0 918H686", 2, 0.74, 3);
    stitch("M0 565H1024M0 922H686");
    seam("M221 603V858M803 603V858", 2, 0.6, 3);
    stitch("M224 603V858M800 603V858");
    both(() => {
      for (const x of [193, 242, 298, 385]) {
        bar(x - 4, 568, 8, 8, 0.32, 3, 4);
        bar(x - 2, 569, 4, 4, 1.2, 2, 2);
      }
    });
    return svg();
  }
  if (flight) {
    // Independent zip tapes on the folded-collar block and a dedicated
    // leg print aligned with the bellows on the bloused trouser mesh.
    if (leg) {
      both(() => {
        seam("M768 99V959M638 113Q681 174 746 193", 2.3, 0.72, 2);
        stitch("M774 110V958M644 111Q682 168 748 186");
        panel("M705 296L713 289H850L857 297V460L849 468H713L705 460Z", 0.7, 2);
        bar(708, 292, 146, 173, 0.94, 1, 7);
        seam("M716 313V455H848V313", 1.7, 0.88, 2, "3 3");
        bar(706, 290, 150, 54, 0.71, 2, 4);
        bar(708, 292, 146, 45, 1.09, 1, 4);
        zip(838, 316, 115, 90, 1.25);
        seam("M560 482L649 503L728 482M560 630L641 647L728 627", 2, 0.94, 2);
        stitch("M561 488L649 509L728 488M561 636L641 653L728 633");
        zip(713, 701, 147, 0, 1.15);
        bar(512, 929, 500, 38, 0.92, 2);
      });
    } else {
      both((flip) => {
        seam(
          "M354 380V569M391 220L387 345L356 384M175 310H321L351 372",
          1.8,
          0.76,
          2,
        );
        stitch("M360 382V564M395 221L391 347L361 383M177 315H317");
        bar(0, 0, 76, 210, 0.96, 2);
        bar(50, 0, 21, 210, 1.08, 1);
        seam("M76 0V209M76 151H132M111 180H337", 1.5, 0.76, 2);
        if (flip) {
          bar(266, 72, 66, 74, 0.68, 2, 4);
          bar(268, 74, 62, 70, 0.91, 1, 4);
          for (let y = 81; y < 126; y += 12)
            seam("M274 " + y + "h39", 1.5, 0.83, 2);
          zip(319, 78, 58, 0, 0.91);
        }
        // Single, lightly sloped breast welt and narrow piping.
        zip(489, 349, 70, 72, 0.94);
        seam("M418 377L428 428L447 460V519", 1.2, 0.86, 2);
        stitch("M415 372L492 344M416 384L424 427M502 281V526");
        panel("M355 391L388 414L376 409L384 435Z", 0.84);
        panel("M356 511L400 499L384 510L398 509L372 519Z", 0.84);
        panel("M405 526L440 505L428 520Z", 1.09);
        seam("M302 373L310 476L298 523", 1.5, 0.82, 2);
        seam("M431 468L401 509", 3, 0.66, 2);
        stitch("M435 469L405 510");
      });
      bar(375, 0, 274, 209, 0.95, 1);
      seam("M393 157H631M390 205H634", 2, 0.7, 2);
      bar(504, 279, 16, 248, 0.91, 1);
      zip(512, 279, 256, 0, 1.06);
      bar(0, 527, 1024, 42, 0.66, 2);
      bar(0, 529, 1024, 37, 1, 2);
      stitch("M0 534H1024M0 561H1024");
      for (const x of [265, 372, 464, 546, 638, 745]) {
        bar(x, 525, 14, 45, 0.75, 2, 2);
        bar(x + 2, 525, 10, 45, 1, 1, 2);
      }
      bar(490, 535, 44, 25, 0.52, 2, 3);
      bar(492, 537, 40, 20, 0.92, 3, 2);
      bar(497, 540, 30, 14, 0.82, 2, 1);
      bar(514, 546, 18, 3, 1, 3);
      bar(0, 569, 1024, 56, 0.86, 1);
    }
    return svg();
  }
  both((flip) => {
    seam("M354 376L356 592", 1.9, 0.65, 2);
    stitch("M358 379L360 589");
    if (!patrol) {
      panel("M348 375L370 388L404 420L377 401L383 417Z", 0.83);
      panel("M365 543L418 514L394 532L404 531Z", 0.84);
      panel("M247 518L317 553L282 542L288 546Z", 0.87);
      panel(
        "M0 0H450V210L352 376L310 363L243 313L0 321Z",
        fleece ? 0.88 : 0.96,
        battle ? 0 : 2,
      );
      seam("M444 214L392 312L352 376L250 314H158", 2, 0.66, 2);
      stitch("M445 219L395 314L355 379");
    }
    // Tapered waist inserts, flatlock and sleeve bindings.
    if (shell || bare || roll) {
      panel("M302 347L354 375L401 407L390 486L415 590H301L322 493Z", 0.85, 2);
      seam("M352 374L401 407L390 486L415 590", 2, 0.54, 2);
      stitch("M398 411L387 486L412 589");
    }
    if (roll) {
      bar(213, 0, 70, 210, 0.82, 2);
      bar(245, 0, 34, 210, 1.07, 2);
      panel("M246 70L253 162L247 149L246 186Z", 0.74, 2);
      seam("M252 0V210M275 0V210", 1, 0.78, 1, "2 2");
      bar(241, 91, 56, 25, 0.54, 1, 3);
      bar(242, 93, 53, 21, 1.08, 1, 3);
      snap(282, 103);
    } else if (patrol) {
      bar(222, 0, 64, 210, 1, 2);
      seam("M283 0V210", 1, 1.26, 1);
    } else {
      bar(0, 0, 79, 210, 0.58, 2);
      bar(51, 0, 25, 210, 1, 2);
      stitch("M54 0V210M73 0V210");
      bar(54, 98, 19, 65, 0.67, 2, 2);
      bar(55, 101, 17, 60, 1.2, 2, 2);
      snap(63, 112);
      panel("M155 34L176 17H215L235 44L222 84H167Z", 0.82, 2);
      stitch("M158 35L177 20H214L231 45L220 81H169Z");
      if (!bare && !battle) {
        bar(255, 71, 71, 74, 0.7, 2, 5);
        bar(257, 73, 67, 70, 1.12, 2, 4);
        seam("M260 76H321V140H260Z", 0.85, 0.74, 2, "2 2");
        bar(264, 82, 37, 52, 0.85, 2, 2);
        zip(313, 79, 58, 0, 0.78);
      }
    }
    if (patrol) {
      panel("M417 353H493V423L480 434H430L417 423Z", 0.61, 2);
      panel("M419 355H491V422L479 431H431L419 422Z", 1.04);
      seam(
        "M423 370V420L432 428H478L487 420V370M448 376V431M462 376V431",
        1,
        0.74,
        2,
      );
      panel("M415 350H495V373L455 385L415 373Z", 0.55, 2);
      panel("M416 351H494V370L455 381L416 370Z", 0.92, 1);
      stitch("M419 368L455 378L491 368");

      bar(424, 329, 62, 13, 0.68, 2, 1);
      bar(426, 330, 58, 10, 1.1, 2);
      if (!flip) bar(431, 332, 48, 6, 0.86, 3);
    }
    if (shell || fleece) {
      zip(433, 450, 90, 22, 0.82);
      if (shell && flip) zip(482, 343, 70, 5, 0.82);
    }
  });
  if (patrol) {
    bar(381, 0, 262, 210, 0.98, 2);
    bar(501, 253, 22, 336, 0.92, 1);
    seam("M502 258V587M522 258V587", 1.3, 0.67, 2);
  } else {
    bar(384, 155, 256, 55, 0.82, 2);
    bar(384, 176, 256, 27, 1.12, 2);
    stitch("M389 179H635M389 200H635");
    if (battle) {
      bar(497, 249, 30, 340, 0.63, 2);
      bar(499, 250, 26, 338, 0.88, 2);
      stitch("M502 252V585M521 252V585");
    } else {
      // The torso and stand collar meet at 259 / 207 on separate UV
      // islands. Run one tape across the join with a single pull at the lip.
      zip(512, 255, shell ? 331 : 152, 0, 1, !shell && !fleece);
      zip(512, shell || fleece ? 175 : 169, shell || fleece ? 34 : 39);
      if (roll || bare) {
        bar(550, 330, 66, 12, 1, 2, 2);
        bar(553, 334, 17, 4, 1, 3);
        bar(574, 334, 4, 4, 1, 3);
      }
    }
  }
  bar(0, 570, 1024, 36, 0.81, 2);
  stitch("M0 575H1024");
  if (battle || patrol) closures(art, cut);
  if (bare)
    both(() => {
      seam(
        "M383 213L383 294L384 351L365 382M329 213L329 350L358 384",
        7,
        0.68,
        2,
      );
      stitch("M390 218L390 293L390 352L371 386M322 218L322 350L351 384");
    });
  return svg();
}

// Small round hardware has its own UV island so the cloth can stretch independently.
function closures({ bar, seam, add }, cut) {
  const police = cut === "Patrol";
  bar(440, 696, 144, 144, 0.56, police ? 2 : 3);
  for (const [r, t] of [
    [48, 1.32],
    [44, 1],
    [34, 0.66],
    [30, 0.92],
  ])
    bar(512 - r, 768 - r, 2 * r, 2 * r, police ? t : t * 0.61, 3, r);
  if (!police) bar(496, 736, 32, 7, 1.13, 1, 3);
  for (const x of [502, 522]) bar(x - 5, 763, 10, 10, 0.31, 2, 5);
  if (police) return;
  // The same tile is sewn onto both sleeves. The left tile carries Fawn.
  for (const offset of [12, 702]) {
    add('<g transform="translate(' + offset + ' 625)">');
    bar(0, 0, 310, 390, 0.5, 3, 15);
    bar(5, 5, 300, 380, 1, 0, 13);
    seam("M14 16H296V374H14Z", 3, 0.69, 3, "5 4");
    bar(16, 95, 278, 272, 0.56, 2, 9);
    bar(20, 99, 270, 264, 0.94, 1, 8);
    seam("M26 105H284V357H26Z", 3, 0.8, 3, "5 5");
    bar(1, 8, 308, 88, 0.65, 3, 7);
    bar(4, 8, 302, 78, 1.06, 0, 7);
    seam("M12 71L25 79H285L298 71", 3, 0.64, 3, "5 4");
    if (offset === 702) {
      const logo = fs
        .readFileSync("src/marks/fawn.svg", "utf8")
        .split("</title>")[1]
        .split("</svg>")[0];
      bar(52, 129, 206, 206, 0.36, 3, 21);
      seam("M64 142H246V322H64Z", 3, 1, 1, "5 4");
      add(
        '<g transform="translate(71 148) scale(1.4)" fill="rgb(238,80,0)">' +
          logo +
          "</g>",
      );
    }
    add("</g>");
  }
}
