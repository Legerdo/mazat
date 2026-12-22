// Fitted trouser cuts for tools/bake-ocp.mjs --trousers.
// UV coordinates use the same 1024-unit drafting grid as the field uniform.
export const trousers = [
  {
    id: "Combat",
    label: "Modern combat pants",
    colors: ["#687064", "#414a46", "#32383e"],
  },
  {
    id: "Bloused",
    label: "Bloused uniform trousers",
    colors: ["#baa575", "#74784c", "#694934"],
    camo: true,
  },
  {
    id: "Cargo",
    label: "Tactical cargo pants",
    colors: ["#b79a76", "#856449", "#39393a"],
  },
  {
    id: "Duty",
    label: "Police duty trousers",
    colors: ["#343f55", "#1e2536", "#8293a7"],
  },
];

export function tailorLeg(id, rig, pos, uv, norm, unit) {
  const blouse = id === "Bloused",
    duty = id === "Duty",
    cargo = id === "Cargo";
  // Do not move the waist or seat. Use the same ankle centers as the
  // closed-boot fitter, with a raised fold above the shaft on bloused legs.
  const sewn = new Map();
  for (let i = 0; i < pos.length; i += 3) {
    // The inseam is split into two UV islands with different normals.
    // Both copies need precisely the same displacement through knee bends.
    const key = pos.slice(i, i + 3).join("/");
    if (sewn.has(key)) {
      const j = sewn.get(key);
      pos.splice(i, 3, ...pos.slice(j, j + 3));
      continue;
    }
    sewn.set(key, i);
    const v = Math.round(1024 * uv[(2 * i) / 3 + 1]);
    if (v < 280) continue;
    const sign = Math.sign(pos[i]),
      y = pos[i + 1] / unit;
    const cx = sign * (rig === "Rimor" ? 0.085 : 0.076),
      cz = rig === "Rimor" ? -0.039 : -0.033;
    const a = Math.atan2(pos[i + 2] - cz, pos[i] - cx);
    if (v >= 859) {
      const ring = v < 890 ? 0 : v < 920 ? 1 : v < 954 ? 2 : v < 970 ? 3 : 4;
      const radii = blouse
        ? [74, 79, 47, 45, 45]
        : duty
          ? [60, 60, 59, 59, 59]
          : cargo
            ? [69, 65, 57, 56, 56]
            : [57, 53, 48, 46, 46];
      const heights = blouse
        ? [326, 272, 234, 205, 168]
        : duty
          ? [300, 236, 169, 122, 100]
          : cargo
            ? [312, 249, 175, 146, 118]
            : [296, 227, 182, 154, 124];
      const wave = Math.cos(5 * a + 0.54 * ring);
      const r =
        radii[ring] +
        (blouse && ring < 2
          ? 5 * wave - 9 * Math.max(0, -sign * Math.cos(a))
          : 0);
      pos[i] = cx + unit * r * Math.cos(a);
      pos[i + 1] =
        unit * (heights[ring] + (blouse && ring < 2 ? 8 * Math.sin(3 * a) : 0));
      pos[i + 2] = cz + unit * r * Math.sin(a) * (duty ? 1.13 : 1.05);
    } else {
      const lower = Math.min(1, Math.max(0, (500 - y) / 155));
      const upper = Math.max(0, 1 - Math.abs(y - 792) / 135);
      // The block's inherited normals point inward. Expand the outer leg
      // only, preserving the inner seam during a stride.
      const width =
        (blouse ? 14 : cargo ? 10 : duty ? 1 : 3) * upper +
        (blouse ? 11 : cargo ? 6 : duty ? 0 : -2) * lower;
      const outside = Math.min(1, Math.max(0, Math.abs(pos[i]) / unit / 80));
      pos[i] -= unit * width * norm[i] * outside;
      pos[i + 2] -= unit * width * norm[i + 2];
      if (blouse && v > 745) pos[i + 1] += unit * (v - 745) * 0.14;
    }
  }
}

// Draped panels sample barycentric skin weights on the original shell. Each
// has a sunk perimeter, a narrow return and a raised flap or reinforced face.
export function sewPanels(id, vertex, face, count) {
  for (const flip of [false, true]) {
    function patch(x0, y0, x1, y1, height, profile, chamfer = 0) {
      const n = Math.ceil((x1 - x0) / 14),
        m = Math.ceil((y1 - y0) / 14);
      const ticks = (a, b, k) => [
        a,
        a + 3,
        ...Array.from({ length: k - 1 }, (_, i) => a + ((b - a) * (i + 1)) / k),
        b - 3,
        b,
      ];
      const xs = ticks(x0, x1, n),
        ys = ticks(y0, y1, m);
      for (const [j, y] of ys.entries())
        for (const [k, x] of xs.entries()) {
          const edge = Math.min(j, k, ys.length - 1 - j, xs.length - 1 - k);
          const i = count(),
            w = xs.length;
          // Taper each end of the outline in UV space so the edges of
          // the relief follow the mitres on the fabric and knee inserts.
          const inset = Math.max(0, chamfer - Math.min(y - y0, y1 - y));
          const u = x + inset * (1 - (2 * (x - x0)) / (x1 - x0));
          const h = profile ? profile(u, y) : height;
          vertex(
            flip ? 1024 - u : u,
            y,
            edge === 0 ? -1 : edge === 1 ? h * 0.57 : h,
          );
          if (j && k) {
            face(i - w - 1, i - w, i);
            face(i - w - 1, i, i - 1);
          }
        }
    }
    if (id === "Combat") {
      patch(684, 272, 837, 434, 14, (x, y) => (y < 322 ? 16 : 11), 12);
      patch(
        578,
        483,
        704,
        627,
        12,
        (x, y) =>
          Math.max(2, 20 - 0.0025 * (x - 641) ** 2 - 0.002 * (y - 554) ** 2),
        24,
      );
      patch(702, 689, 805, 779, 7, null, 10);
    } else if (id === "Bloused") {
      patch(705, 289, 857, 468, 16, (x, y) => (y < 342 ? 21 : 16), 7);
    } else if (id === "Cargo") {
      patch(
        663,
        271,
        850,
        476,
        22,
        (x, y) => {
          const fold = Math.min(1, Math.abs(x - 763) / 13);
          const flap = 344 - Math.abs(x - 744) * 0.22;
          return y < flap ? 23 : 12 + 6 * fold;
        },
        14,
      );
      patch(701, 679, 813, 802, 10, (x, y) => (y < 720 ? 14 : 9), 9);
    } else patch(713, 245, 805, 376, 5);
  }
}

export function drawTrousers(id, { bar, panel, seam, snap, both }) {
  const duty = id === "Duty",
    combat = id === "Combat",
    cargo = id === "Cargo",
    blouse = id === "Bloused";
  const line = (d, w = 2) => seam(d, w, 0.56, 2);
  const stitch = (d, t = 1.17) => seam(d, 1, t, 1, "2.2 2");
  function zip(x, y, w) {
    bar(x, y, w, 9, 0.68, 3, 3);
    bar(x + 2, y + 2, w - 4, 2, 1.3, 2);
    for (let i = x + 4; i < x + w - 4; i += 4) bar(i, y + 4, 2, 2, 1.22, 1);
    bar(x + 6, y + 1, 9, 11, 1.3, 3, 1);
    bar(x + 7, y + 8, 7, 19, 0.82, 3, 2);
    bar(x + 9, y + 11, 3, 10, 1.35, 1, 1);
  }
  both((flip) => {
    // Belt facing, bar-tacked loops, slash pockets and rear welt.
    bar(512, 0, 512, 101, 0.74, 2);
    bar(512, 56, 512, 41, 1, 1);
    line("M512 56H1024M512 97H1024");
    stitch("M512 60H1024M512 93H1024");
    for (const x of [612, 727, 863]) {
      bar(x, 52, 22, 54, 0.62, 2, 3);
      bar(x + 2, 53, 18, 50, 1.07, 1);
      line("M" + (x + 4) + " 59h14m-14 37h14", 1.4);
    }
    line("M640 98Q675 174 758 200", 3);
    seam("M768 102V961", 3, 0.84, 2);
    stitch("M649 99Q680 166 761 194M772 101V956");
    line("M812 164L921 151", 7);
    stitch("M813 157L919 145");
    if (!duty) {
      panel("M806 167L928 153L926 195L865 212L806 202Z", 0.78);
      line("M806 167L928 153L926 195L865 212L806 202Z");
      stitch("M811 172V198L864 207L921 192V158");
      if (!blouse) snap(864, 190);
    }
    if (duty) {
      // Narrow double side piping, ironed front and rear creases.
      bar(752, 98, 23, 873, 0.82, 2);
      bar(755, 98, 3, 873, 1, 3);
      bar(766, 98, 5, 873, 0.87, 3);
      seam("M638 196L641 422L639 954M886 297L884 954", 3, 0.86, 1);
      seam("M642 195L645 422L643 954M890 297L888 954", 2, 1.12, 1);
      bar(712, 245, 93, 132, 0.77, 2, 7);
      bar(715, 247, 87, 126, 0.98, 1, 5);
      line("M715 276H802", 4);
      stitch("M718 280V369H799V280");
      bar(733, 255, 51, 7, 1, 2, 3);
      bar(769, 256, 12, 5, 1.08, 3, 2);
      snap(758, 267);
    } else if (combat) {
      // Inset behind the bend, with a small return at each side tab.
      const stretch =
        "M782 490L834 476Q886 499 941 473L973 501L962 617L932 635Q876 619 815 643L783 624Z";
      panel(stretch, 0.82, 1);
      seam(stretch, 1.9, 0.8, 2);
      stitch(
        "M793 493L834 481Q886 504 940 479L968 502M790 622L815 637Q876 614 932 630L958 614",
        0.96,
      );
      // Bias-cut stretch yoke above a floating, bevelled knee cup.
      const yoke = "M553 404L613 438H675L721 405L734 501L694 533H577L552 509Z";
      panel(yoke, 0.97, 2);
      line(yoke, 1.7);
      seam("M557 410L611 442H678L721 411", 1.4, 1.12, 1);
      for (let i = 0; i < 5; i++) {
        const d = "M568 " + (426 + 9 * i) + "l43 23h64l36 -22";
        seam(d, 5, 0.77, 2);
        seam(d, 2, 1.32, 2);
      }
      const facing =
        "M554 500L588 469H692L727 498L717 620L682 657H602L565 622Z";
      panel(facing, 0.87, 1);
      line(facing, 2.4);
      stitch("M560 502L590 474H690L722 501L712 618L680 652H604L570 620Z");
      // Articulation and compression tabs wrap behind the knee.
      for (const y of [503, 590]) {
        const d = "M711 " + y + "l49 10 64 -4 11 8 -2 17 -76 5 -48 -8Z";
        panel(d, 1.03, 2);
        line(d, 1.6);
        stitch("M722 " + (y + 5) + "l37 8 62 -4");
        bar(747, y + 9, 16, 31, 0.76, 3, 3);
        bar(751, y + 12, 8, 25, 1.16, 2, 1);
        bar(755, y + 11, 5, 26, 1.1, 1, 1);
      }
      const rim = "M575 507L600 481H681L708 508L701 604L677 630H606L581 605Z";
      panel(rim, 0.59, 3);
      seam(rim, 1.5, 1.16, 1);
      panel(
        "M580 509L602 485H679L703 510L698 601L675 625H608L586 601Z",
        1.36,
        3,
      );
      panel(
        "M580 509L602 485H679L703 510L691 514L673 496H607L590 515Z",
        1.64,
        3,
      );
      panel("M587 593L611 611H673L697 590V602L675 625H608L586 601Z", 0.94, 3);
      panel(
        "M591 518L608 497H672L693 518L686 589L667 609H614L596 591Z",
        0.72,
        3,
      );
      panel(
        "M596 520L611 501H670L688 520L681 586L664 604H617L600 587Z",
        1.18,
        3,
      );
      panel("M596 520L611 501H670L688 520L675 516H610Z", 1.49, 3);
      for (const y of [530, 548, 566]) {
        seam("M611 " + (y + 3) + "l30 9 30 -9", 3, 1.58, 3);
        seam("M611 " + y + "l30 9 30 -9", 4, 0.68, 3);
      }
      for (const x of [601, 679])
        for (const y of [510, 597]) {
          bar(x - 4, y - 4, 8, 8, 0.55, 3, 4);
          bar(x - 2.5, y - 3, 5, 4, 1.34, 1, 2);
        }
      // Low-profile thigh and calf zip compartments.
      for (const [x, y, w, h] of [
        [684, 272, 153, 162],
        [702, 689, 103, 90],
      ]) {
        const pocket =
          "M" +
          (x + 12) +
          " " +
          y +
          "h" +
          (w - 24) +
          "l12 12v" +
          (h - 26) +
          "l-14 14h-" +
          (w - 28) +
          "l-14 -14v-" +
          (h - 26) +
          "Z";
        panel(pocket, 1.05, 1);
        line(pocket, 2.5);
        panel(
          "M" +
            x +
            " " +
            (y + 12) +
            "l12 -12h" +
            (w - 24) +
            "l12 12v25l-28 10h-" +
            (w - 45) +
            "l-17 -8Z",
          1,
          2,
        );
        seam(
          "M" + (x + 2) + " " + (y + 38) + "l15 8h" + (w - 45) + "l26 -10",
          1.8,
          0.67,
          3,
        );
        zip(x + 12, y + 15, w - 24);
        stitch(
          "M" +
            (x + 6) +
            " " +
            (y + 45) +
            "v" +
            (h - 62) +
            "l11 11h" +
            (w - 34) +
            "l11 -11v-" +
            (h - 62),
        );
      }
      panel("M685 341L718 368V422H698L685 412Z", 0.89, 1);
      line("M684 338L722 367V431M806 318V432", 1.6);
      stitch("M685 345L717 369V424M811 319V426");
      bar(738, 383, 52, 21, 1, 2, 3);
      for (let x = 748; x < 778; x += 11)
        seam("M" + x + " 398l7 -9", 4, 1.32, 1);
      seam("M697 655L721 676H776L805 657", 2, 0.77, 2);
    } else if (blouse) {
      // Angled field pocket with a soft single pleat. Let the pattern run
      // through the flap and the knee reinforcement.
      bar(704, 289, 153, 179, 0.65, 0, 8);
      bar(708, 294, 145, 171, 1, 0, 6);
      panel("M755 318H788V461L768 451L754 462Z", 0.76);
      panel("M761 324H784V457L767 447L761 457Z", 1.08);
      const flap = "M706 305L854 290V331L844 337L718 357L706 353Z";
      panel(flap, 1.06);
      line(flap);
      stitch(
        "M711 309L849 295V328L843 333L719 352L711 350ZM713 360V459H846V340",
      );
      line("M556 468L619 489H720V649L650 658L569 639Z", 1.7);
      stitch("M562 475L619 494H715V643L650 653L574 635Z");
      for (const y of [508, 613])
        line("M562 " + y + "l42 8M720 " + y + "l-39 8", 2);
    } else if (cargo) {
      // The slash pocket continues into the forward edge of the bellows.
      const side =
        "M673 162L700 189L761 210V274L685 327L666 319L668 268L629 239Z";
      panel(side, 0.94, 1);
      seam("M673 162L629 239L668 268V299", 2, 0.85, 2);
      stitch("M676 166L636 238L672 264");
      seam("M668 218L724 246", 9, 0.84, 2);
      seam("M668 216L724 244", 5, 0.93, 3);
      seam("M668 212L724 240", 2, 1.23, 1);
      bar(675, 219, 7, 21, 1.2, 3, 2);
      seam("M678 223V233", 1.8, 1.16, 1);
      // A double-layer bellows with a mitred flap and concealed closure.
      const pocket = "M663 286L678 271H835L850 286V459L833 476H680L663 459Z";
      panel(pocket, 0.77, 2);
      line(pocket, 2.4);
      panel("M670 291H843V455L829 469H684L670 455Z", 1.24, 2);
      panel("M678 301H835V451L824 463H690L678 451Z", 1.04, 1);
      line("M678 313V451L690 463H824L835 451V315", 1.5);
      stitch("M683 318V449L692 458H822L830 449V318");
      panel("M744 312H782V462L764 454L744 462Z", 0.84, 1);
      panel("M751 319H775V462L764 454L751 462Z", 1.1, 1);
      seam("M751 336V462M775 336V462", 1.6, 0.84, 2);
      stitch("M755 340V453M771 340V453");
      const flap =
        "M662 286L678 270H835L851 286V318L836 329L742 349L675 334L662 322Z";
      panel(flap, 0.96, 2);
      line(flap, 2.2);
      panel(
        "M666 287L679 274H834L847 287V310L833 320L742 339L677 325L666 316Z",
        1.01,
        1,
      );
      seam("M667 317L678 326L742 340L834 321L847 311", 2, 1.22, 1);
      stitch("M670 314L681 322L742 335L832 316L844 309", 0.83);
      // Narrow equipment loop and satin keeper, with a chevron bar tack.
      bar(704, 273, 28, 96, 0.66, 2, 3);
      bar(707, 274, 22, 91, 1.07, 2, 2);
      stitch("M710 280V359H726V280");
      bar(701, 306, 34, 26, 0.72, 3, 4);
      bar(704, 308, 28, 22, 1.39, 3, 3);
      bar(708, 312, 20, 14, 0.64, 3, 1);
      bar(710, 313, 16, 12, 1.15, 2, 1);
      seam("M712 345l6 5 6 -5", 2, 1.32, 1);
      bar(802, 291, 29, 11, 1, 3, 2);
      bar(808, 294, 17, 3, 1.3, 1);
      // Separate the zip on the left from the pen channel on the right.
      if (flip) zip(781, 369, 51);
      else {
        line("M787 351V452M789 367H832", 1.5);
        stitch("M792 373H825V444L819 452H792Z");
      }
      seam(
        "M711 477L742 501V638L706 679M827 476L797 501V638L811 673",
        2,
        0.91,
        2,
      );
      stitch("M717 477L747 501V641L713 678M821 476L792 501V641L806 673");
      const calf = "M701 689L711 679H803L813 689V791L802 802H712L701 791Z";
      panel(calf, 1.03, 1);
      line(calf);
      panel("M702 690L712 680H802L812 690V709L773 728H702Z", 1.04, 2);
      seam("M703 728H773L811 709", 2, 0.72, 2);
      stitch("M708 733V787L716 795H799L806 788V719M706 722H772L807 705");
      bar(731, 687, 19, 56, 0.78, 2, 2);
      bar(733, 688, 15, 53, 1, 1, 2);
      bar(731, 716, 19, 10, 1, 3, 2);
      // Reinforced fronts, angled twin-needle seam and shaping darts.
      const knee = "M554 521L594 487H672L717 518L710 640L675 675H606L563 647Z";
      panel(knee, 0.95, 1);
      seam(knee, 1.8, 0.93, 2);
      seam(
        "M560 524L596 493H670L711 521M570 644L608 669H673L704 637",
        1.5,
        1.15,
        1,
      );
      stitch("M564 527L598 498H668L706 524M571 638L610 664H670L701 634", 0.77);
      for (const y of [539, 620]) {
        const t = y < 560 ? 1 : -1;
        panel("M558 " + y + "l44 " + t * 12 + "l-43 " + -t * 4 + "Z", 0.89, 2);
        panel("M714 " + y + "l-40 " + t * 12 + "l39 " + -t * 4 + "Z", 0.89, 2);
      }
    }
    if (!duty) {
      bar(512, 935, 512, 37, 0.9, blouse ? 0 : 2);
      line("M512 935H1024");
      stitch("M512 941H1024");
      if (combat || cargo) {
        bar(694, 938, 97, 25, 1, 1, 3);
        snap(714, 950);
      }
    }
    line("M512 965H1024", 3);
    stitch("M512 958H1024");
    line("M566 94V221L562 252M953 97L954 213");
  });
  line("M587 98V202Q587 218 565 228");
  stitch("M582 100V201Q582 218 566 222");
}
