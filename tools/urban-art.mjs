import { clothArt } from "./cloth-art.mjs";

// Hand-lettered prints on the garment UV grid. Channel numbers describe
// fabric roles so piping and art stay recolorable alongside the panels.
export function artwork(cut) {
  const { bar, seam, panel, both, add, svg } = clothArt();
  const group = (transform, draw) => {
    add('<g transform="' + transform + '">');
    draw();
    add("</g>");
  };
  const dot = (x, y, r, i = 3, l = 1) =>
    bar(x - r, y - r, r * 2, r * 2, l, i, r);
  const star = (x, y, r, i) =>
    group("translate(" + x + " " + y + ") scale(" + r / 10 + ")", () =>
      panel(
        "M0 -12L2 -3L9 -6L5 0L12 2L3 3L0 13L-2 3L-10 6L-5 0L-11 -2L-3 -3Z",
        1,
        i,
      ),
    );
  const stitch = (d, i = 1) => {
    seam(d, 1.9, 0.76, i);
    seam(d, 0.9, 1.13, i, "2.5 2");
  };
  const stripe = (d, w, ink = 2) => {
    seam(d, w + 2, 0.71, ink);
    seam(d, w, 1, ink);
  };
  function crest(x, y, s) {
    group("translate(" + x + " " + y + ") scale(" + s + ")", () => {
      panel("M-17 -16H17V0Q17 13 0 20Q-17 13 -17 0Z", 1, 3);
      panel("M-14 -13H14V0Q14 11 0 17Q-14 11 -14 0Z", 1, 2);
      panel("M-11 5L-10 -8L0 0L10 -8L11 5L7 3L6 -1L0 7L-6 -1L-7 3Z", 1, 3);
      star(0, -21, 4, 3);
    });
  }
  function digits(x, y, s, ink = 3, outline = 2) {
    group("translate(" + x + " " + y + ") scale(" + s + ")", () => {
      for (const d of [
        "M-52 0H-15L-6 9V31L-42 54V61H-6V75H-58V46L-22 23V14H-42V23H-58V8Z",
        "M7 0H49L58 9V30L50 37L58 44V66L49 75H7V61H41V44H18V30H41V14H7Z",
      ]) {
        seam(d, 7, 1, outline);
        seam(d, 3, 1, 1);
        panel(d, 1, ink);
      }
    });
  }
  const button = (x, y, r) => {
    for (let [scale, l] of [
      [1.1, 0.5],
      [1, 1.1],
      [0.8, 0.76],
      [0.69, 1],
    ])
      dot(x, y, r * scale, 3, l);
    seam(
      "M" +
        (x - r * 0.27) +
        " " +
        (y - r * 0.27) +
        "l" +
        r * 0.54 +
        " " +
        r * 0.54 +
        "m0 -" +
        r * 0.54 +
        "l-" +
        r * 0.54 +
        " " +
        r * 0.54,
      r * 0.16,
      0.51,
      3,
    );
  };
  if (["Baby", "Band", "Football"].includes(cut)) {
    const team = cut === "Football";
    if (team) {
      for (let v of [0, 512])
        group("translate(0 " + v + ")", () => {
          for (let u = 215; u < 785; u += 52) {
            bar(u, 70, 25, 410, 0.9, 1);
            panel("M" + u + " 110l25 24v283l-25 -27Z", 0.85, 1);
          }
          both(() => {
            panel("M0 0H460L221 230L158 338H0Z", 1, 2);
            seam("M427 77L211 210", 6, 1, 3);
            seam("M397 77L194 201", 2, 1, 3);
            panel("M246 219Q289 333 280 453H212V274Z", 1, 2);
          });
        });
      crest(599, 198, 0.96);
      panel("M404 207L415 194H443L433 201H418L414 207Z", 1, 3);
      const seven = "M454 241H570V260L513 344H479L537 260H454Z";
      seam(seven, 7, 1, 2);
      panel(seven, 1, 3);
      group("translate(512 760) scale(1.22 1.14) translate(-512 -234)", () => {
        seam(seven, 7, 1, 2);
        panel(seven, 1, 3);
      });
    }
    for (const v of [0, 512]) {
      group("translate(0 " + v + ")", () => {
        both(() => {
          const d = "M55 143L117 226";
          stripe(d, 18);
          seam("M61 143L123 226", 2, 1, 3);
          stitch("M244 230V445");
        });
        stripe("M206 447H818", cut === "Baby" ? 19 : 10);
        seam("M218 435H805", 1.4, 1, 3);
      });
    }
    if (cut === "Baby") {
      // Both panels end at the shoulder seam. Follow the actual neckline
      // on each UV island, keeping the binding the same depth on the neck.
      panel("M436 77H588L584 99Q512 174 440 99Z", 1, 2);
      panel("M436 562H588L584 610Q512 623 440 610Z", 1, 2);
    } else {
      stripe("M408 55Q512 199 616 55", 25, cut === "Band" ? 1 : 2);
      stripe("M413 569Q512 635 611 569", 25, cut === "Band" ? 1 : 2);
    }
    if (cut === "Baby") {
      group("translate(512 207) scale(1.42 .71) translate(-512 -210)", () => {
        // Counter the knit block's vertical UV stretch to keep the fruit round.
        seam("M493 227Q515 207 510 185Q521 202 535 220", 4, 1, 2);
        panel(
          "M511 191Q489 194 484 174Q503 174 511 191M512 190Q518 173 537 178Q530 193 512 190",
          1,
          2,
        );
        for (let [x, y] of [
          [488, 232],
          [536, 229],
        ]) {
          dot(x, y, 17, 2);
          dot(x - 5, y - 5, 4);
        }
        star(561, 200, 8, 3);
        star(460, 213, 6, 3);
      });
    }
    if (cut === "Band") {
      // NOVA tour shirt, with an eclipse above a mountain range.
      group("translate(512 172) scale(1.22 .82) skewX(-9)", () => {
        for (let d of [
          "M-137 56V5L-123 1L-98 30V0L-85 -2V50H-98L-124 21V53Z",
          "M-76 41V7L-66 -4H-30L-21 5V39L-31 49H-67ZM-60 9V36H-37V9Z",
          "M-14 -4H4L19 30L35 -3H51L27 49H11Z",
          "M43 50L76 0H100L135 58L114 56L90 13L77 33H93L100 46H69L65 51Z",
        ])
          add(
            '<path d="' + d + '" fill-rule="evenodd" fill="rgb(150,160,0)"/>',
          );
      });
      dot(512, 281, 65, 3);
      dot(527, 268, 54, 1);
      for (let i = 0; i < 10; i++)
        seam("M416 " + (290 + 6 * i) + "h192", 1 + i * 0.32, 1, 1);
      both(() => {
        panel("M334 360L378 279L401 301L439 249L499 349L515 376Z", 1, 2);
        panel(
          "M327 370L377 293L385 330L438 260L426 312L444 298L480 358L457 339L475 385Z",
          1,
          1,
        );
        panel(
          "M347 363L400 327L371 361L410 343L395 368L457 345L406 377Z",
          1,
          3,
        );
        star(400, 238, 10, 2);
        star(377, 262, 5, 3);
        star(443, 229, 4, 2);
      });
      panel("M438 370L508 302L522 322L542 296L606 373Z", 1, 2);
      panel("M460 373L505 316L495 349L544 306L544 332L559 324L599 373Z", 1, 1);
      star(516, 264, 23, 2);
      for (let i = -3; i <= 3; i++) star(512 + i * 22, 394, 5, 3);
      group("translate(512 688)", () => {
        dot(0, 0, 31, 3);
        dot(6, -3, 25, 1);
        star(2, -2, 11, 2);
      });
    }
    if (cut === "Baby") bar(0, 660, 32, 200, 1, 2);
    return svg();
  }
  if (cut === "Cutoff") {
    bar(0, 315, 1024, 127, 1, 2);
    seam("M250 122H774", 2, 0.72, 1);
    both(() => {
      stripe("M229 511L228 601Q228 681 293 681T380 639L386 460", 14);
      bar(350, 437, 17, 233, 1, 3);
      bar(350, 591, 17, 20, 0.8, 2);
      panel("M393 864L438 751H514V864Z", 0.85, 1);
      stripe("M394 864L439 751", 8, 2);
      seam("M437 762L401 853", 1, 1, 3);
      stitch("M441 755H512M396 861H512");
    });
    bar(0, 896, 1024, 110, 0.96, 2);
    for (let u = 0; u < 1024; u += 4) bar(u, 898, 1.2, 100, 0.8, 2);
    bar(0, 899, 1024, 4, 1, 3);
    panel(
      "M483 711L507 664H548L535 680H515L510 688H534L510 715L519 696H502L494 711Z",
      1,
      3,
    );
    return svg();
  }
  if (cut === "Aloha") {
    // Repeat a hand-drawn split palm frond and a five-petal hibiscus.
    for (let j = -1; j < 10; j++)
      for (let i = -1; i < 9; i++) {
        group(
          "translate(" +
            (i * 119 + (j % 2) * 57) +
            " " +
            j * 101 +
            ") rotate(" +
            (((i * 74 + j * 47) % 142) - 71) +
            ")",
          () => {
            group("translate(-11 37) rotate(-36)", () => {
              for (let k = 0; k < 7; k++) {
                group(
                  "translate(0 " + -k * 12 + ") scale(" + (1 - k * 0.087) + ")",
                  () => {
                    panel(
                      "M0 0Q-32 -1 -43 -32Q-8 -23 0 0M0 0Q9 -34 43 -40Q34 -13 0 0",
                      k % 2 ? 0.84 : 1,
                      2,
                    );
                  },
                );
              }
              seam("M0 12V-92", 2, 1, 2);
            });
            group("translate(32 29) rotate(14)", () => {
              for (let k = 0; k < 5; k++)
                group("rotate(" + k * 72 + ")", () => {
                  panel(
                    "M0 1Q-25 -17 -19 -31Q-16 -37 -7 -36Q4 -45 12 -35Q26 -34 19 -21Q13 -6 0 1",
                    1,
                    3,
                  );
                  panel("M0 0L-8 -25L0 -14L5 -28L6 -16Z", 0.69, 3);
                });
              dot(0, 0, 6, 1);
              seam("M0 1Q-1 -17 13 -21", 2, 1.4, 3);
              dot(14, -21, 3, 3, 1.5);
            });
          },
        );
      }
    both(() => {
      stripe("M478 192L463 423L445 601", 6);
      stripe("M278 0V211", 13);
    });
    seam("M0 831H524V699M610 649V873H788V649", 5, 1, 1);
    seam("M6 822H512", 2, 1, 3);
    button(922, 720, 82);
    return svg();
  }

  if (cut === "Flannel") {
    for (let a of [0, 90])
      group("rotate(" + a + " 512 512)", () => {
        for (let x = 0; x < 1100; x += 88) {
          bar(x, 0, 38, 1024, 1, 2);
          bar(x + 5, 0, 28, 1024, 0.56, 1);
          for (let k = 7; k < 33; k += 4) bar(x + k, 0, 2, 1024, 1, 2);
          bar(x + 41, 0, 2, 1024, 0.78, 2);
          bar(x + 57, 0, 2, 1024, 1, 3);
          bar(x + 61, 0, 1, 1024, 1, 3);
          bar(x + 83, 0, 2, 1024, 0.78, 2);
        }
      });
    both(() => {
      stripe("M501 261V628", 2);
      stitch("M205 307H348M39 3V208M87 6V209");
      seam("M382 366H460V427L421 437L382 427Z", 3, 0.67, 2);
      stitch("M386 371H455V424L421 432L386 424Z");
      bar(382, 359, 79, 13, 0.83, 2);
      bar(382, 359, 79, 2, 1, 3);
    });
    button(512, 768, 51);
    return svg();
  }
  // Long sleeve block, separate UV islands for turned collar and binding.
  bar(0, 660, 1024, 195, 1, 2);
  bar(0, 700, 1024, 7, 0.7, 2);
  bar(0, 713, 1024, 6, 1, 3);
  bar(0, 789, 1024, 6, 0.68, 2);
  const mock = cut === "Mock",
    raglan = cut === "Raglan",
    diamond = cut === "Diamond",
    basket = cut === "Mesh",
    thermal = cut === "Longline";
  if (mock) {
    bar(378, 145, 268, 70, 1, 2);
    for (let x = 382; x < 639; x += 3) bar(x, 150, 0.9, 60, 1.25, 2);
    seam("M393 201H636", 2.5, 1, 3);
  }
  if (raglan) {
    bar(0, 0, 1024, 210, 1, 2);
    both(() => {
      const path = "M493 209Q391 292 352 415L218 216";
      panel(path, 1, 2);
      seam("M494 210Q396 293 353 415", 2, 0.64, 2);
      bar(155, 0, 26, 210, 0.83, 2);
      bar(181, 0, 6, 210, 1, 1);
      bar(192, 0, 3, 210, 1, 1);
    });
    digits(568, 330, 0.51, 3, 2);
  }
  if (basket || diamond) {
    if (diamond) {
      for (let x = 193; x < 830; x += 19) bar(x, 214, 1.1, 405, 1, 2);
      both(() => {
        stripe("M255 0V212", 23);
        seam("M260 0V212", 4, 1, 3);
        stripe("M502 350V610", 6);
      });
      bar(507, 349, 10, 271, 1, 1);
      button(512, 768, 52);
      crest(577, 366, 1.36);
    } else {
      both(() => {
        panel("M329 351L355 428L378 602H316Z", 1, 2);
        seam("M360 400L392 608", 5, 1, 3);
        seam("M338 401L321 608", 5, 1, 3);
      });
      digits(512, 389, 1.16);
      // Leave clear fabric between the binding, star row and chest number.
      for (let i = -2; i <= 2; i++) {
        const size = i === 0 ? 1 : 0.76;
        group("translate(" + (512 + 24 * i) + " " + (364 - i * i) + ") scale(" + size + ")", () =>
          panel("M0 -10L2.8 -3.2L10 -3L4.5 1.8L6.2 9L0 5L-6.2 9L-4.5 1.8L-10 -3L-2.8 -3.2Z", 1, 2),
        );
      }
      // Rear panel is split at the spine.
      for (let x of [201, 823]) digits(x, 343, 1.58);
      bar(572, 546, 51, 24, 1, 3);
      bar(575, 549, 45, 18, 1, 2);
      bar(579, 555, 17, 5, 1, 1);
      star(611, 557, 6, 1);
    }
  }
  if (thermal) {
    both(() => {
      seam("M360 402Q402 514 366 602", 2, 0.86, 2);
      seam("M359 408Q396 514 362 602", 1, 1, 3);
    });
    bar(503, 250, 18, 106, 1, 2);
    for (const y of [274, 305, 337]) button(512, y, 4.5);
  }
  if (cut !== "Bardot" && !diamond && !basket && !raglan)
    stitch("M202 575H822");
  if (cut === "Bardot") {
    bar(0, 544, 1024, 83, 1, 2);
    bar(0, 544, 1024, 4, 1, 3);
    both(() => {
      for (let u = 402; u < 509; u += 40) {
        for (let y = 262; y < 524; y += 26) {
          seam(
            "M" + u + " " + y + "q19 13 0 26m19 -26q-19 13 0 26",
            4,
            0.89,
            1,
          );
          seam("M" + (u - 1) + " " + y + "q19 13 0 26", 2, 1.07, 1);
        }
      }
    });
  }
  if (!basket && !diamond && !raglan)
    both(() => {
      bar(0, 0, 81, 210, 1, 2);
      for (let u = 40; u < 80; u += 4) bar(u, 0, 1, 210, 0.81, 2);
      bar(79, 0, 2, 210, 1, 3);
    });

  if (cut !== "Bardot") {
    bar(0, 591, 1024, 13, 1, 2);
    seam("M195 590H837", 1, 1, 3);
  }
  return svg();
}
