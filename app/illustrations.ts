// Coordinates are in a 460 × 164 view box. Labels use centered anchors.
type Plate = {
  caption: string;
  lines: string;
  accent: string;
  text: [number, number, string][];
};
export const plates: Record<string, Plate> = {
  T1A: {
    caption:
      "The station must be above the 50 km boundary to meet the space station definition. Height is schematic.",
    lines:
      "M14 133Q230 70 446 133M28 66H432M79 117V78M59 118L79 78L99 113M68 101H90M105 79Q119 89 108 98M100 84Q107 89 102 94",
    accent:
      "M275 16L299 29L289 47L265 34ZM268 17L251 8L246 19L263 28ZM301 37L321 47L316 58L296 47ZM277 42L268 56",
    text: [
      [157, 25, "Space station"],
      [152, 57, "50 km boundary"],
      [265, 146, "Earth’s surface"],
    ],
  },
  T1C: {
    caption:
      "A normal grant lasts ten years. File in the 90 days before expiration. After expiration, a late applicant has up to two years to renew and must wait for renewal to transmit. Timeline compressed.",
    lines: "M22 83H438M42 69V97M220 69V97M414 69V97",
    accent: "M42 83H220M220 53V113",
    text: [
      [122, 43, "90 days before"],
      [327, 43, "2 years after"],
      [125, 136, "Renew on time"],
      [337, 136, "Late renewal"],
      [220, 20, "Expiration"],
    ],
  },
  T1D: {
    caption:
      "A command goes out to control a device. Telemetry brings measurements back. Ordinary personal messages cannot be hidden in commands.",
    lines:
      "M18 46H112V116H18ZM32 60H97V77H32ZM34 94H78M91 89a7 7 0 1 0 1 0M344 72H378V106H344ZM344 82H311V95H344M378 82H411V95H378M361 72V54M352 45Q361 63 370 45",
    accent:
      "M127 61H298L286 53M298 61L286 69M298 111H127L139 103M127 111L139 119",
    text: [
      [212, 45, "Command"],
      [212, 137, "Telemetry"],
      [63, 139, "Ground"],
      [362, 139, "Space"],
    ],
  },
  T1E: {
    caption:
      "With remote control the operator works at a control point away from the transmitter. A control link connects the two.",
    lines:
      "M28 33H142V101H28ZM86 101V119M59 119H113M45 69L62 69L71 50L82 89L92 65H125M315 86H427V119H315ZM329 100H374M395 96a7 7 0 1 0 1 0M371 86V26L355 43M371 26L387 43",
    accent: "M151 72H304L292 63M304 72L292 81M151 72L163 63M151 72L163 81",
    text: [
      [87, 147, "Control point"],
      [231, 52, "Link"],
      [370, 147, "Transmitter"],
    ],
  },
  T1F: {
    caption:
      "An ordinary 23-minute contact with a starting ID. Identify again by minutes 10 and 20 and when you finish at minute 23.",
    lines: "M30 83H430M30 74V92M200 74V92M370 74V92M421 74V92",
    accent:
      "M30 83V43M200 83V43M370 83V43M421 83V43M185 31H215M15 31H45M355 31H385M406 31H436",
    text: [
      [30, 23, "ID"],
      [200, 23, "ID"],
      [370, 23, "ID"],
      [421, 23, "ID"],
      [30, 114, "0"],
      [200, 114, "10"],
      [370, 114, "20"],
      [421, 114, "23"],
      [229, 148, "Minutes on air"],
    ],
  },
  T2C: {
    caption:
      "Net control manages turn-taking. Each of three participating stations waits for direction unless reporting an emergency.",
    lines:
      "M148 14H312V54H148ZM76 98V133L60 115M76 133L92 115M230 98V133L214 115M230 133L246 115M384 98V133L368 115M384 133L400 115",
    accent:
      "M162 54L76 86L85 75M76 86H91M230 54V86L222 75M230 86L238 75M298 54L384 86L375 75M384 86H369",
    text: [
      [230, 40, "Net control"],
      [76, 154, "Shelter"],
      [230, 154, "Supply"],
      [384, 154, "Base"],
    ],
  },
  T3C: {
    caption:
      "An HF skywave bends back through ionized layers. A typical UHF path continues through them. Heights and curvature are exaggerated.",
    lines:
      "M10 157Q230 76 450 157M12 79Q230 3 448 79M12 56Q230 -20 448 56M52 143Q206 -54 411 144",
    accent: "M52 143L109 11L95 21M109 11L111 28",
    text: [
      [48, 27, "UHF"],
      [255, 87, "HF skywave"],
      [230, 147, "Earth"],
    ],
  },
  T4A: {
    caption:
      "Place the inline meter in the RF path between transmitter and antenna. The DC power connection is separate.",
    lines:
      "M20 45H144V105H20ZM33 59H94V79H33ZM118 61a10 10 0 1 0 1 0M214 45H322V105H214ZM229 86Q268 35 307 86M389 75V17L373 36M389 17L405 36M86 105V137H29",
    accent: "M144 75H214M322 75H389M268 90L285 63",
    text: [
      [81, 30, "Radio"],
      [268, 30, "Meter"],
      [388, 104, "Antenna"],
      [161, 143, "DC supply"],
    ],
  },
  T4B: {
    caption:
      "The taller signal clears the squelch threshold. A weaker signal is still present even when muted.",
    lines:
      "M24 16V129H435M25 123L86 119L100 91L115 117L190 121L255 118L278 24L302 115L433 121",
    accent: "M24 69H436",
    text: [
      [102, 151, "Muted"],
      [278, 151, "Open"],
      [118, 56, "Squelch level"],
    ],
  },
  T5B: {
    caption:
      "Equal steps of about 3 dB double power each time. The bars are proportional to watts.",
    lines:
      "M45 121H421M76 121V96H144V121M196 121V71H264V121M316 121V21H384V121",
    accent: "M76 96H144M196 71H264M316 21H384",
    text: [
      [110, 145, "5 W"],
      [230, 145, "10 W"],
      [350, 145, "20 W"],
      [110, 83, "Start"],
      [230, 58, "+3 dB"],
      [350, 17, "+6 dB"],
    ],
  },
  T5C: {
    caption:
      "A capacitor stores energy in the electric field between plates. An inductor stores energy in a magnetic field around a winding.",
    lines:
      "M32 78H101M101 37V119M132 37V119M132 78H198M252 78H286a14 14 0 0 1 28 0a14 14 0 0 1 28 0a14 14 0 0 1 28 0a14 14 0 0 1 28 0H431",
    accent:
      "M107 52H126M107 78H126M107 104H126M280 46Q342 5 404 46M280 93Q342 134 404 93",
    text: [
      [116, 147, "Electric · F"],
      [343, 147, "Magnetic · H"],
    ],
  },
  T6A: {
    caption:
      "A single pole, single throw switch is shown open at left. A single pole, double throw switch at right selects the upper of two destinations.",
    lines:
      "M20 80H72M146 80H208M251 80H289M365 46H439M365 113H439M78 74a6 6 0 1 0 .1 0M140 74a6 6 0 1 0 .1 0M295 74a6 6 0 1 0 .1 0M359 40a6 6 0 1 0 .1 0M359 107a6 6 0 1 0 .1 0",
    accent: "M83 77L137 45M300 77L354 49",
    text: [
      [110, 146, "SPST · open"],
      [340, 146, "SPDT · select"],
    ],
  },
  T6B: {
    caption:
      "The diode symbol’s bar marks the cathode. Under ordinary forward bias conventional current flows from anode to cathode.",
    lines: "M42 81H198V43L257 81L198 119V81M257 43V119M257 81H418",
    accent: "M145 23H315L303 14M315 23L303 32",
    text: [
      [100, 69, "Anode"],
      [355, 69, "Cathode"],
      [230, 148, "Forward current"],
    ],
  },
  T6D: {
    caption:
      "An ideal full-wave rectifier turns both halves of an AC input into pulses of the same polarity. Smoothing would be a later stage.",
    lines:
      "M15 78H203M257 78H445M15 78Q38 1 62 78Q85 155 109 78Q132 1 156 78Q179 155 203 78",
    accent:
      "M257 78Q280 1 304 78Q327 1 351 78Q374 1 398 78Q421 1 445 78M213 78H247L237 69M247 78L237 87",
    text: [
      [109, 144, "AC input"],
      [351, 144, "Pulsating DC"],
    ],
  },
  T7A: {
    caption:
      "Mixing 146.520 MHz and 135.820 MHz gives a difference of 10.700 MHz and a sum of 282.340 MHz. The following filter selects one output.",
    lines:
      "M29 68H180M250 68H430M215 103V129M215 33a35 35 0 1 0 .1 0M190 43L240 93M190 93L240 43",
    accent:
      "M166 60L179 68L166 76M415 60L428 68L415 76M207 116L215 103L223 116",
    text: [
      [98, 53, "146.520 MHz"],
      [217, 150, "135.820 MHz"],
      [342, 52, "Sum + difference"],
    ],
  },
  T7B: {
    caption:
      "A simulated 146 MHz fundamental and its second and third harmonics at 292 and 438 MHz. Heights are illustrative.",
    lines: "M23 16V118H440M151 118V22M279 118V77M407 118V94",
    accent: "M145 22H157M273 77H285M401 94H413",
    text: [
      [151, 142, "146"],
      [279, 142, "292"],
      [407, 142, "438"],
      [59, 142, "MHz"],
      [267, 52, "2×"],
      [407, 70, "3×"],
    ],
  },
  T7C: {
    caption:
      "For a bench test, replace the antenna with a suitable dummy load. The non-inductive resistor dissipates transmitter power as heat.",
    lines:
      "M20 45H152V107H20ZM33 58H91V82H33ZM120 63a11 11 0 1 0 .1 0M152 77H250M250 45H428V108H250ZM250 77H286L294 63L308 91L322 63L336 91L350 63L364 91L371 77H428",
    accent:
      "M303 38q12 -7 0 -14t0 -14M336 38q12 -7 0 -14t0 -14M369 38q12 -7 0 -14t0 -14",
    text: [
      [87, 134, "Transmitter"],
      [338, 134, "50 Ω dummy load"],
    ],
  },
  T8A: {
    caption:
      "Illustrative occupied widths. A 3 kHz SSB voice signal is one fifth as wide as a 15 kHz FM voice signal.",
    lines:
      "M102 23V135H431M164 129V139M226 129V139M288 129V139M350 129V139M412 129V139M102 37H164V63H102",
    accent: "M102 83H412V109H102",
    text: [
      [48, 56, "SSB"],
      [48, 103, "FM"],
      [222, 56, "3 kHz"],
      [259, 102, "15 kHz"],
    ],
  },
  T8B: {
    caption:
      "For a receiver on Earth, an approaching satellite appears higher in frequency. A receding one appears lower. The path reads left to right.",
    lines:
      "M24 112Q230 -70 436 112M230 136V108L218 120M230 108L242 120M105 51L230 126L355 51M87 43L110 31L122 53L99 65ZM338 53L350 31L373 43L361 65Z",
    accent: "M216 24H249L237 15M249 24L237 33",
    text: [
      [94, 95, "Higher"],
      [367, 95, "Lower"],
      [230, 159, "Observer"],
    ],
  },
  T8C: {
    caption:
      "One bearing points east from A. A second points northeast from B. Their intersection suggests where to look for the signal.",
    lines:
      "M30 42H430M115 146L253 8M79 34a8 8 0 1 0 .1 0M133 120a8 8 0 1 0 .1 0",
    accent: "M219 29a13 13 0 1 0 .1 0M157 35L169 42L157 49M170 76H185V91",
    text: [
      [78, 24, "A"],
      [101, 133, "B"],
      [327, 82, "Likely source"],
    ],
  },
  T8D: {
    caption:
      "DMR time division alternates two slots on one repeater channel. A radio programmed for slot one follows every other time slice.",
    lines:
      "M19 56H89V98H19ZM159 56H229V98H159ZM299 56H369V98H299ZM19 124H439L427 115M439 124L427 133",
    accent: "M89 56H159V98H89ZM229 56H299V98H229ZM369 56H439V98H369Z",
    text: [
      [230, 33, "One RF channel"],
      [54, 83, "1"],
      [124, 83, "2"],
      [194, 83, "1"],
      [264, 83, "2"],
      [334, 83, "1"],
      [404, 83, "2"],
      [225, 151, "Time"],
    ],
  },
  T9B: {
    caption:
      "Coax cross section. Insulation separates the central conductor from a surrounding conductive shield. A jacket protects the outside.",
    lines:
      "M106 19a63 63 0 1 0 .1 0M106 26a56 56 0 1 0 .1 0M106 40a42 42 0 1 0 .1 0M106 68a14 14 0 1 0 .1 0M166 55L205 24H263M154 73L209 61H263M137 94L209 98H263M106 82L187 137H263",
    accent: "M106 74a8 8 0 1 0 .1 0M106 33a49 49 0 1 0 .1 0",
    text: [
      [342, 29, "Jacket"],
      [342, 66, "Shield"],
      [342, 103, "Insulation"],
      [342, 142, "Conductor"],
    ],
  },
  T0A: {
    caption:
      "Simplified US single-hot example. Overcurrent protection is in series with hot. Protective ground bonds the chassis separately. This is a concept diagram, not installation guidance.",
    lines:
      "M117 39H179M239 39H355M355 95H117M325 24V17H433V124H325V109M117 139H382V124M179 30H239V48H179Z",
    accent:
      "M179 39H239M355 39H393V47L385 51L401 58L385 65L401 72L385 79L393 83V95H355",
    text: [
      [59, 44, "Hot"],
      [59, 100, "Neutral"],
      [59, 145, "Ground"],
      [208, 21, "Fuse"],
      [354, 72, "Load"],
    ],
  },
  T0B: {
    caption:
      "Reject a site where a falling structure could approach utility wires. Allow for the entire antenna and get a utility and professional assessment. This drawing gives no clearance approval.",
    lines:
      "M12 144H448M74 144V21M54 38H94M324 144V17M300 32H348M298 26H440M295 46H440",
    accent:
      "M74 21A123 123 0 0 1 197 144H74M202 112H311M213 104L202 112L213 120M300 104L311 112L300 120",
    text: [
      [123, 137, "Fall area"],
      [386, 78, "Wires"],
      [255, 94, "Gap?"],
    ],
  },
};
