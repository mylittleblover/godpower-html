/* Theme composition owns appearance only. No classroom state or business commands. */
window.GodpowerTheme = (() => {
  "use strict";
  const KEY = "godpower_appearance_v1";
  const names = { classic: "上帝的力量", marx: "马克思的力量" };
  /* Genuine naive-icons (MIT, 48x48 hand-drawn folk-art SVG) with warm earth-brown #794f27 strokes. */
  const classicIcons = {
    home: '<path d="M6 24 L24 8 L42 24" fill="#F4A6A4"/><path d="M10 22 L10 40 L38 40 L38 22" fill="#E9C46A"/><rect x="20" y="28" width="8" height="12" fill="#264653"/><circle cx="16" cy="30" r="1.5" fill="#794f27"/><circle cx="32" cy="30" r="1.5" fill="#794f27"/>',
    battle:
      '<path d="M16 32 L38 10" stroke="#794f27" stroke-width="3" fill="none"/><path d="M32 32 L10 10" stroke="#794f27" stroke-width="3" fill="none"/><circle cx="14" cy="34" r="4.5" fill="#E9C46A"/><circle cx="34" cy="34" r="4.5" fill="#E9C46A"/><path d="M10.5 37.5 L7.5 40.5" stroke="#794f27" fill="none"/><path d="M37.5 37.5 L40.5 40.5" stroke="#794f27" fill="none"/><circle cx="7" cy="41" r="2.2" fill="#264653" stroke="none"/><circle cx="41" cy="41" r="2.2" fill="#264653" stroke="none"/>',
    gift: '<rect x="8" y="20" width="32" height="22" fill="#E76F51"/><rect x="8" y="14" width="32" height="8" fill="#F4A6A4"/><path d="M24 14 L24 42" stroke="#794f27" stroke-width="3"/><path d="M18 14 C 12 10 16 4 22 8 C 24 10 24 14 24 14 Z" fill="#F4A6A4"/><path d="M30 14 C 36 10 32 4 26 8 C 24 10 24 14 24 14 Z" fill="#F4A6A4"/>',
    history:
      '<path d="M12 8 L36 8 L25 24 L36 40 L12 40 L23 24 Z" fill="#FAEDCD"/><path d="M16.5 12 L31.5 12 L25 22 Z" fill="#E9C46A" stroke="none"/><path d="M17 36 L31 36 L25 28 Z" fill="#E9C46A" stroke="none"/><path d="M11 8 L37 8" stroke="#794f27" stroke-width="3.5" fill="none"/><path d="M11 40 L37 40" stroke="#794f27" stroke-width="3.5" fill="none"/>',
    archive:
      '<rect x="7" y="12" width="34" height="10" rx="3" fill="#E9C46A"/><path d="M9 22 L9 40 L39 40 L39 22" fill="#2A9D8F"/><rect x="19" y="28" width="10" height="6" rx="2" fill="#FAEDCD" stroke="none"/>',
    spark:
      '<path d="M18 7 L22 14 L29 18 L22 22 L18 29 L14 22 L7 18 L14 14 Z" fill="#E9C46A" stroke="none"/><path d="M32 22 L35 27 L40 30 L35 33 L32 38 L29 33 L24 30 L29 27 Z" fill="#E76F51" stroke="none"/><path d="M36 5 L38 8 L41 10 L38 12 L36 15 L34 12 L31 10 L34 8 Z" fill="#F4A6A4" stroke="none"/>',
    settings:
      '<path d="M24 6 L27 11 L33 10 L34 16 L40 18 L37 23 L40 28 L34 30 L33 36 L27 35 L24 40 L21 35 L15 36 L14 30 L8 28 L11 23 L8 18 L14 16 L15 10 L21 11 Z" fill="#264653"/><circle cx="24" cy="23" r="6" fill="#E9C46A"/>',
    users:
      '<circle cx="15" cy="14" r="6" fill="#264653"/><path d="M5 34 C 5 26 9 23 15 23 C 19 23 22 24 24 26 L 24 40 L 8 40 Z" fill="#264653"/><circle cx="29" cy="18" r="7.5" fill="#E76F51"/><path d="M14 42 C 14 33 21 30 29 30 C 37 30 43 33 43 42 Z" fill="#2A9D8F"/>',
    sound:
      '<path d="M8 18 L16 18 L26 10 L26 38 L16 30 L8 30 Z" fill="#264653"/><path d="M31 16 C36 20 36 28 31 32" fill="none" stroke="#E9C46A" stroke-width="4"/><path d="M37 10 C42 15 42 33 37 38" fill="none" stroke="#E9C46A" stroke-width="3.5"/>',
    book: '<path d="M24 14 C 19 9 12 8 6 10 L6 36 C 12 34 19 35 24 40 Z" fill="#FAEDCD"/><path d="M24 14 C 29 9 36 8 42 10 L42 36 C 36 34 29 35 24 40 Z" fill="#E9C46A"/><path d="M24 14 L24 40" stroke="#794f27" stroke-width="3" fill="none"/><path d="M11 17 L19 19" stroke="#8B5E3C" stroke-width="2" fill="none"/><path d="M11 23 L19 25" stroke="#8B5E3C" stroke-width="2" fill="none"/><path d="M29 19 L37 17" stroke="#794f27" stroke-width="2" fill="none"/><path d="M29 25 L37 23" stroke="#794f27" stroke-width="2" fill="none"/>',
    shield:
      '<path d="M24 6 L38 12 V24 C38 34 32 39 24 42 C16 39 10 34 10 24 V12 Z" fill="#2A9D8F"/><path d="M18 24 L23 29 L31 20" stroke="#FFFFFF" stroke-width="3" fill="none"/>',
    lock: '<path d="M16 21 L 16 15 C 16 7 32 7 32 15 L 32 21" stroke="#794f27" stroke-width="4" fill="none"/><rect x="10" y="21" width="28" height="19" rx="3" fill="#E9C46A"/><circle cx="24" cy="29" r="3" fill="#794f27"/><path d="M24 29 L 21.5 35 L 26.5 35 Z" fill="#794f27"/>',
    lock_open:
      '<path d="M16 21 L 16 15 C 16 7 32 7 32 15 L 32 16" fill="none" stroke="#794f27" stroke-width="4"/><rect x="10" y="21" width="28" height="19" rx="3" fill="#E9C46A"/><circle cx="24" cy="29" r="3" fill="#794f27"/><path d="M24 29 L 21.5 35 L 26.5 35 Z" fill="#794f27"/>',
    arrow:
      '<path d="M9 24 L30 24" stroke="#794f27" stroke-width="4"/><path d="M25 15 L39 24 L25 33 Z" fill="#E76F51"/>',
    north_east:
      '<path d="M10.56 37.44 L26.83 21.17" stroke="#794f27" stroke-width="4" fill="none"/><path d="M36.73 11.27 L33.19 27.54 L20.46 14.81 Z" fill="#E76F51"/>',
    chevron_left:
      '<path d="M29 12 L 17 24 L 29 36" fill="none" stroke="#794f27" stroke-width="3.5"/>',
    chevron_right:
      '<path d="M19 12 L 31 24 L 19 36" fill="none" stroke="#794f27" stroke-width="3.5"/>',
    search:
      '<path d="M29 29 L39.5 39.5" stroke="#264653" stroke-width="5.5"/><circle cx="19" cy="19" r="13.5" fill="#2A9D8F"/><circle cx="19" cy="19" r="8.5" fill="#FAEDCD" stroke="none"/><circle cx="19" cy="19" r="4.5" fill="#2A9D8F" stroke="none"/><circle cx="15.5" cy="15.5" r="2.3" fill="#FFFFFF" stroke="none"/>',
    add: '<circle cx="24" cy="24" r="17" fill="#E9C46A"/><path d="M24 15 L 24 33" stroke="#794f27" stroke-width="4.5"/><path d="M15 24 L 33 24" stroke="#794f27" stroke-width="4.5"/>',
    undo: '<path d="M24 10 A 14 14 0 1 1 11.9 17" fill="none" stroke="#794f27" stroke-width="4.5"/><path d="M17 10 L24 5.5 L24 14.5 Z" fill="#E76F51"/>',
    hand: '<rect x="7" y="21" width="7" height="17" rx="2" fill="#2A9D8F"/><path d="M16 38 L 16 23 L 23 12 C 25 9.5 27.5 11 26.5 14 L 24.5 20 L 33 20 C 36.5 20 38 22.5 37 25.5 L 34 35 C 33.3 37 31.8 38 29.5 38 Z" fill="#E9C46A"/>',
    casino:
      '<rect x="10" y="10" width="28" height="28" rx="5" fill="#FAEDCD"/><circle cx="17" cy="17" r="2.5" fill="#794f27" stroke="none"/><circle cx="31" cy="17" r="2.5" fill="#794f27" stroke="none"/><circle cx="24" cy="24" r="2.5" fill="#794f27" stroke="none"/><circle cx="17" cy="31" r="2.5" fill="#794f27" stroke="none"/><circle cx="31" cy="31" r="2.5" fill="#794f27" stroke="none"/>',
    trophy:
      '<path d="M14 12 C 6 12 6 22 14 22" stroke="#794f27" stroke-width="3" fill="none"/><path d="M34 12 C 42 12 42 22 34 22" stroke="#794f27" stroke-width="3" fill="none"/><path d="M14 7 L 34 7 L 34 17 C 34 25 29 29 24 29 C 19 29 14 25 14 17 Z" fill="#E9C46A"/><path d="M24 29 L 24 37" stroke="#794f27" stroke-width="3"/><rect x="15" y="37" width="18" height="4.5" rx="2" fill="#8B5E3C"/><path d="M24 8.1 L 26.16 13.08 L 31.47 13.41 L 27.32 17.23 L 28.98 22.7 L 24 19.72 L 19.02 22.7 L 20.68 17.23 L 16.53 13.41 L 21.84 13.08 Z" fill="#794f27" stroke="none"/><path d="M24 11.09 L 25.27 14.03 L 28.41 14.22 L 25.96 16.48 L 26.94 19.71 L 24 17.95 L 21.06 19.71 L 22.04 16.48 L 19.59 14.22 L 22.73 14.03 Z" fill="#E76F51" stroke="none"/>',
    info: '<circle cx="24" cy="24" r="17" fill="none" stroke="#794f27" stroke-width="3.5"/><circle cx="24" cy="15.5" r="2.2" fill="#2A9D8F"/><path d="M24 22.5 L24 34" fill="none" stroke="#2A9D8F" stroke-width="4"/>',
    zoom_in:
      '<circle cx="20" cy="20" r="12.5" fill="none" stroke="#2A9D8F" stroke-width="4"/><path d="M29.5 29.5 L40 40" stroke="#794f27" stroke-width="4.5"/><path d="M20 15 L20 25 M15 20 L25 20" stroke="#E76F51" stroke-width="4"/>',
    zoom_out:
      '<circle cx="20" cy="20" r="12.5" fill="none" stroke="#2A9D8F" stroke-width="4"/><path d="M29.5 29.5 L40 40" stroke="#794f27" stroke-width="4.5"/><path d="M15 20 L25 20" stroke="#E76F51" stroke-width="4"/>',
    restart:
      '<path d="M11 16.5 A 15 15 0 0 1 37 16.5" fill="none" stroke="#2A9D8F" stroke-width="4.5"/><path d="M40.7 23 L33 18.8 L41 14.2 Z" fill="#E76F51" stroke-width="3"/><path d="M37 31.5 A 15 15 0 0 1 11 31.5" fill="none" stroke="#2A9D8F" stroke-width="4.5"/><path d="M7.3 25 L15 29.2 L7 33.8 Z" fill="#E76F51" stroke-width="3"/>',
    play: '<circle cx="24" cy="24" r="19.2" fill="#2A9D8F"/><path d="M19.2 16.32 L33.6 24 L19.2 31.68 Z" fill="#E9C46A"/>',
    trending_up:
      '<path d="M8 34 L17 24 L24 29 L32 19" stroke="#2A9D8F" stroke-width="4.5" fill="none"/><path d="M 36.88 14.12 L 33.30 22.90 L 28.10 17.70 Z" fill="#E76F51"/>',
    bolt: '<path d="M27 5 L11 26 L21 26 L18 43 L37 20 L26 20 Z" fill="#E76F51" stroke="none"/>',
    star: '<path d="M24 6 L29 18 L42 19 L32 28 L35 41 L24 34 L13 41 L16 28 L6 19 L19 18 Z" fill="#E9C46A"/><circle cx="20" cy="22" r="1.3" fill="#794f27"/><circle cx="28" cy="22" r="1.3" fill="#794f27"/>',
    leaderboard:
      '<rect x="6" y="27" width="11" height="14" fill="#264653"/><rect x="18" y="16" width="12" height="25" fill="#E9C46A"/><rect x="31" y="22" width="11" height="19" fill="#E76F51"/><path d="M6 41 L42 41" stroke="#794f27" stroke-width="3" fill="none"/>',
    timeline:
      '<path d="M7 40 L41 40 M7 9 L7 40" stroke="#264653" stroke-width="2.5" fill="none"/><path d="M11 32 L20 22 L28 27 L38 13" stroke="#E76F51" stroke-width="3.5" fill="none"/><circle cx="20" cy="22" r="2.5" fill="#E9C46A" stroke="none"/><circle cx="28" cy="27" r="2.5" fill="#E9C46A" stroke="none"/><circle cx="38" cy="13" r="2.5" fill="#E9C46A" stroke="none"/>',
    palette:
      '<path d="M25 6 C 15 6 7 13 7 22 C 7 32 15 40 25 40 C 29 40 31 37 29 34 C 27 31 30 28 34 28 L 37 28 C 41 28 42 25 41 22 C 40 12 34 6 25 6 Z" fill="#FAEDCD"/><circle cx="16" cy="16" r="3.2" fill="#E76F51" stroke="none"/><circle cx="26" cy="12" r="3.2" fill="#E9C46A" stroke="none"/><circle cx="33" cy="18" r="3.2" fill="#2A9D8F" stroke="none"/><circle cx="14" cy="27" r="3.2" fill="#F4A6A4" stroke="none"/>',
    tune: '<line x1="6" y1="15" x2="42" y2="15" stroke="#794f27" stroke-width="3.5"/><line x1="6" y1="24" x2="42" y2="24" stroke="#794f27" stroke-width="3.5"/><line x1="6" y1="33" x2="42" y2="33" stroke="#794f27" stroke-width="3.5"/><circle cx="16" cy="15" r="4.6" fill="#E76F51"/><circle cx="32" cy="24" r="4.6" fill="#2A9D8F"/><circle cx="20" cy="33" r="4.6" fill="#E9C46A"/>',
    animation:
      '<path d="M18 32 L24 42.5 L30 32 Z" fill="#E76F51"/><path d="M24 6 C 16 6 14 16 14 25 L 14 34 L 34 34 L 34 25 C 34 16 32 6 24 6 Z" fill="#FAEDCD"/><path d="M14 28 L8 34 L8 40 L14 36 Z" fill="#E76F51"/><path d="M34 28 L40 34 L40 40 L34 36 Z" fill="#E76F51"/><circle cx="24" cy="20" r="5" fill="#2A9D8F"/>',
    download:
      '<path d="M24 8.64 L24 31.68" stroke="#794f27" stroke-width="4"/><path d="M14.4 24 L24 33.6 L33.6 24" fill="#2A9D8F"/><rect x="8.64" y="37.44" width="30.72" height="5.76" rx="1.92" fill="#E76F51"/>',
    upload:
      '<path d="M24 16.32 L24 39.36" stroke="#794f27" stroke-width="4"/><path d="M14.4 24 L24 14.4 L33.6 24" fill="#E76F51"/><rect x="8.64" y="37.44" width="30.72" height="5.76" rx="1.92" fill="#2A9D8F"/>',
    swap_horiz:
      '<path d="M11 24 L37 24" stroke="#2A9D8F" stroke-width="4" fill="none"/><path d="M6 24 L14 19 L14 29 Z" fill="#2A9D8F" stroke="none"/><path d="M42 24 L34 19 L34 29 Z" fill="#E76F51" stroke="none"/>',
    check:
      '<circle cx="24" cy="24" r="17" fill="#588157"/><path d="M15 24.5 L21 30.5 L32 18.5" stroke="#FFFFFF" stroke-width="4.5" fill="none"/>',
    close:
      '<circle cx="24" cy="24" r="17" fill="#FAEDCD"/><path d="M17 17 L 31 31" stroke="#E76F51" stroke-width="4.5"/><path d="M31 17 L 17 31" stroke="#E76F51" stroke-width="4.5"/>',
    delete:
      '<path d="M10 16 L38 16 L36 42 L12 42 Z" fill="#E76F51"/><path d="M18 16 L18 10 L30 10 L30 16" fill="#F4A6A4"/><path d="M6 16 L42 16" stroke="#794f27" stroke-width="3.5"/><path d="M19 22 L19 36" stroke="#794f27" stroke-width="2.5"/><path d="M29 22 L29 36" stroke="#794f27" stroke-width="2.5"/>',
    send: '<path d="M6 24 L43 7 L31 41 L24.5 27 Z" fill="#E76F51"/><path d="M24.5 27 L43 7 L18 21 Z" fill="#E9C46A"/>',
    stop: '<circle cx="24" cy="24" r="19.2" fill="#2A9D8F"/><rect x="17.28" y="17.28" width="13.44" height="13.44" rx="2.4" fill="#E9C46A"/>',
    rule: '<rect x="10" y="10" width="28" height="32" rx="4" fill="#FAEDCD"/><rect x="18" y="6" width="12" height="8" rx="3" fill="#E9C46A"/><path d="M17 27 L22 32 L31 21" stroke="#588157" stroke-width="4" fill="none"/>',
    chat: '<path d="M8 10 L40 10 L40 32 L26 32 L20 40 L20 32 L8 32 Z" fill="#E9C46A"/><circle cx="16" cy="21" r="1.8" fill="#794f27"/><circle cx="24" cy="21" r="1.8" fill="#794f27"/><circle cx="32" cy="21" r="1.8" fill="#794f27"/>',
    warning:
      '<path d="M24 7 L43 40 L5 40 Z" fill="#E9C46A" stroke="#794f27" stroke-width="3.5"/><path d="M24 18 L24 30" fill="none" stroke="#794f27" stroke-width="4"/><circle cx="24" cy="35" r="2.2" fill="#794f27"/>',
    flame:
      '<path d="M24 5 C 19 13 12 17 12 27 C 12 36 17 42 24 42 C 31 42 36 36 36 27 C 36 19 30 15 29 9 C 26 13 23 11 24 5 Z" fill="#E76F51"/><path d="M24 20 C 20 25 18 28 18 32 C 18 37 21 40 24 40 C 27 40 30 37 30 32 C 30 28 26 26 24 20 Z" fill="#E9C46A"/>',
    crown:
      '<path d="M8 16 L8 34 L40 34 L40 16 L32 24 L24 12 L16 24 Z" fill="#E9C46A"/><circle cx="16" cy="28" r="2" fill="#E76F51" stroke="none"/><circle cx="24" cy="28" r="2" fill="#2A9D8F" stroke="none"/><circle cx="32" cy="28" r="2" fill="#264653" stroke="none"/>',
    medal:
      '<path d="M15 5 L22 17 L12 17 Z" fill="#E76F51"/><path d="M33 5 L26 17 L36 17 Z" fill="#E76F51"/><circle cx="24" cy="30" r="10" fill="#E9C46A"/><path d="M24 24 L26.4 29 L32 29.6 L27.8 33.4 L29 39 L24 36 L19 39 L20.2 33.4 L16 29.6 L21.6 29 Z" fill="#E76F51" stroke="none"/>',
    broom:
      '<rect x="8" y="15" width="32" height="20" rx="8" fill="#E9C46A"/><circle cx="16" cy="22" r="2.5" fill="#8B5E3C" stroke="none"/><circle cx="24" cy="28" r="2" fill="#8B5E3C" stroke="none"/><circle cx="32" cy="21" r="2.5" fill="#8B5E3C" stroke="none"/><circle cx="20" cy="32" r="1.8" fill="#8B5E3C" stroke="none"/>',
    award:
      '<path d="M17 32 L17 43 L24 38.5 L31 43 L31 32 Z" fill="#E76F51"/><circle cx="24" cy="20" r="13" fill="#264653"/><path d="M18 20 L22.5 24.5 L30.5 15.5" stroke="#E9C46A" stroke-width="4" fill="none"/>',
    bell: '<path d="M10 34 C 10 12 38 12 38 34 Z" fill="#E9C46A"/><path d="M8 34 L40 34" stroke="#794f27" stroke-width="3"/><path d="M20 38 C 20 42 28 42 28 38" fill="#E76F51"/><circle cx="24" cy="24" r="1.5" fill="#794f27"/><circle cx="24" cy="29" r="1.5" fill="#794f27"/>',
    folder:
      '<path d="M6 16 L6 38 L42 38 L42 18 L22 18 L18 12 L6 12 Z" fill="#E9C46A"/><path d="M6 18 L42 18" stroke="#794f27" stroke-width="2"/>',
    clock:
      '<circle cx="24" cy="24" r="18" fill="#2A9D8F"/><path d="M24 24 L24 13" stroke="#FFFFFF" stroke-width="3"/><path d="M24 24 L33 28" stroke="#FFFFFF" stroke-width="3"/><circle cx="24" cy="24" r="2" fill="#794f27"/>',
    compass:
      '<circle cx="24" cy="24" r="18" fill="#264653"/><path d="M24 10 L29 24 L24 38 L19 24 Z" fill="#E76F51"/><path d="M24 10 L24 24" stroke="#794f27" stroke-width="2"/>',
    sun: '<circle cx="24" cy="24" r="9.6" fill="#E9C46A"/><path d="M24 4.8 L24 10.56" stroke="#794f27"/><path d="M24 37.44 L24 43.2" stroke="#794f27"/><path d="M4.8 24 L10.56 24" stroke="#794f27"/><path d="M37.44 24 L43.2 24" stroke="#794f27"/><path d="M10.56 10.56 L14.4 14.4" stroke="#794f27"/><path d="M33.6 33.6 L37.44 37.44" stroke="#794f27"/><path d="M10.56 37.44 L14.4 33.6" stroke="#794f27"/><path d="M33.6 14.4 L37.44 10.56" stroke="#794f27"/>',
    sparkles: null,
  };
  classicIcons.sparkles = classicIcons.spark;
  /* Marx-theme distinct naive-icons overrides for flagship navigation and honors. */
  const marxIcons = {
    home: '<path d="M5 20 L9 13 H39 L43 20 Z" fill="#E76F51"/><rect x="9" y="20" width="30" height="19" fill="#FAEDCD"/><rect x="10" y="23" width="28" height="16" fill="#264653"/><rect x="12" y="24" width="4" height="14" fill="#FAEDCD"/><rect x="19" y="24" width="4" height="14" fill="#FAEDCD"/><rect x="26" y="24" width="4" height="14" fill="#FAEDCD"/><rect x="33" y="24" width="4" height="14" fill="#FAEDCD"/><circle cx="24" cy="16.5" r="2.2" fill="#E9C46A" stroke="none"/><path d="M7 39 H41 M6 42 H42" stroke="#794f27" stroke-width="3" fill="none"/>',
    battle:
      '<path d="M13.28 7.03 L 13.28 40.97" stroke="#794f27" stroke-width="3.5"/><path d="M13.28 9.71 C 19.53 6.14 25.79 13.28 32.04 9.71 L 32.04 22.21 C 25.79 25.79 19.53 18.64 13.28 22.21 Z" fill="#E76F51"/><circle cx="13.28" cy="7.03" r="2.23" fill="#E9C46A" stroke="none"/>',
    archive: classicIcons.trophy,
    spark: classicIcons.star,
    sparkles: classicIcons.star,
  };
  const classicEmblem =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="上帝的力量 · 海岛徽记"><rect x="2" y="2" width="60" height="60" rx="16" fill="#19c8b9" stroke="#f7f3df" stroke-width="3"/><rect x="5.5" y="5.5" width="53" height="53" rx="13" fill="none" stroke="#794f27" stroke-opacity="0.24" stroke-width="1.5"/><path d="M9 46 C18 41 25 40 32 40 C39 40 46 41 55 46 L55 50 C55 54.5 51.5 58 47 58 L17 58 C12.5 58 9 54.5 9 50 Z" fill="#f7f3df"/><path d="M12 48.5 C20 44.5 26 43.8 32 43.8 C38 43.8 44 44.5 52 48.5" fill="none" stroke="#82d5bb" stroke-width="2.2" stroke-linecap="round"/><g stroke="#794f27" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M31 44 C24 44 17.5 40.5 15.5 34.5 C21.5 33 28 36 31 44 Z" fill="#6fba2c"/><path d="M33 44 C40 44 46.5 40.5 48.5 34.5 C42.5 33 36 36 33 44 Z" fill="#8ac68a"/><path d="M21 38.5 L28 42.5 M43 38.5 L36 42.5" fill="none" stroke-width="1.6"/></g><path d="M32 10.5 L36.9 21.1 L48.5 22.4 L39.8 30.2 L42.2 41.6 L32 35.8 L21.8 41.6 L24.2 30.2 L15.5 22.4 L27.1 21.1 Z" fill="#f7cd67" stroke="#794f27" stroke-width="2.4" stroke-linejoin="round"/><path d="M32 14.8 L35.1 21.5 L28.9 21.5 Z" fill="#fffbe7" opacity="0.72"/><circle cx="15" cy="14.5" r="2.2" fill="#fffbe7"/><circle cx="49" cy="14.5" r="2" fill="#f8a6b2"/><circle cx="48.5" cy="29.5" r="1.5" fill="#fffbe7"/></svg>';
  const emblem =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="红星麦穗徽记"><rect x="2" y="2" width="60" height="60" rx="16" fill="#c94444" stroke="#fffdf7" stroke-width="3"/><rect x="5.5" y="5.5" width="53" height="53" rx="13" fill="none" stroke="#f7cd67" stroke-opacity="0.45" stroke-width="1.5"/><g fill="none" stroke="#f7cd67" stroke-width="2.2" stroke-linecap="round"><path d="M23 52 Q8 42 15 23 M41 52 Q56 42 49 23"/><path d="M14 34 l-5-3 M15 41 l-5-1.5 M19 48 l-6-0.5 M50 34 l5-3 M49 41 l5-1.5 M45 48 l6-0.5"/></g><path d="M32 11 L36.6 21.1 L47.6 22.3 L39.4 29.8 L41.6 40.7 L32 35.3 L22.4 40.7 L24.6 29.8 L16.4 22.3 L27.4 21.1 Z" fill="#f7cd67" stroke="#794f27" stroke-width="2" stroke-linejoin="round"/><path d="M32 15 L34.8 21.3 L29.2 21.3 Z" fill="#fffdf7" opacity="0.72"/><path d="M24 49 H40 M27 53.5 H37" stroke="#f7cd67" stroke-width="2.2" stroke-linecap="round"/></svg>';
  let theme = "classic",
    active = null,
    classicBrand = null,
    classicViewBox = "0 0 64 64",
    classicIcon = null;
  try {
    if (JSON.parse(localStorage.getItem(KEY))?.theme === "marx") theme = "marx";
  } catch (error) {
    /* Appearance storage may be unavailable; classroom storage is untouched. */
  }
  const classics = new Map();
  function resolveMarkup(name, fallback) {
    const classicMarkup =
      classicIcons[name] ||
      (fallback && classicIcons[fallback]) ||
      (typeof fallback === "string" && fallback.trim().startsWith("<")
        ? fallback
        : "") ||
      classicIcons.star;
    if (!classics.has(name)) classics.set(name, classicMarkup);
    return theme === "marx"
      ? marxIcons[name] || classicMarkup || classicIcons.star
      : classicMarkup;
  }
  function icon(name, fallback) {
    const innerMarkup = resolveMarkup(name, fallback);
    return `<svg class="ui-icon" data-theme-icon="${name}" data-applied-theme="${theme}" viewBox="0 0 48 48" fill="none" stroke="#794f27" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${innerMarkup}</svg>`;
  }
  function name() {
    return names[theme];
  }
  function hydrate(root = document) {
    if (
      !root ||
      typeof root.querySelector !== "function" ||
      !root.querySelector("[data-md3-icon]")
    )
      return;
    for (const host of root.querySelectorAll("[data-md3-icon]")) {
      const key = host.dataset.md3Icon || "";
      if (!key) continue;
      host.outerHTML = icon(key);
    }
  }
  function boot() {
    document.documentElement.dataset.theme = theme;
    document.body?.classList.toggle("theme-marx", theme === "marx");
    if (document.body) document.body.dataset.theme = theme;
  }
  function apply() {
    boot();
    document.title = name() + " V@@VERSION@@";
    const label = document.querySelector(".gp-brand-label");
    if (label?.firstChild?.nodeType === Node.TEXT_NODE)
      label.firstChild.textContent = name() + " ";
    const title = document.getElementById("gpIntroTitle");
    if (title) title.textContent = name();
    document
      .getElementById("gpIntro")
      ?.setAttribute("aria-label", "滑动解锁进入" + name());
    document
      .querySelector(".gp-home")
      ?.setAttribute("aria-label", name() + "首页");
    const foot = document.querySelector(".gp-footnote");
    if (foot) foot.textContent = name() + " · 让每一次参与都有力量";
    const brandSvgNode = document.querySelector(
      "#gpBrandMount svg,#gpIntroLogo svg",
    );
    if (brandSvgNode) {
      if (classicBrand === null) {
        classicBrand = brandSvgNode.innerHTML;
        classicViewBox = brandSvgNode.getAttribute("viewBox") || "0 0 64 64";
      }
      brandSvgNode.innerHTML =
        theme === "marx"
          ? emblem.slice(emblem.indexOf(">") + 1, emblem.lastIndexOf("</svg>"))
          : classicBrand;
      brandSvgNode.setAttribute(
        "viewBox",
        theme === "marx" ? "0 0 64 64" : classicViewBox,
      );
    }
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon) {
      classicIcon ??= favicon.href;
      favicon.href =
        theme === "marx"
          ? "data:image/svg+xml," + encodeURIComponent(emblem)
          : classicIcon;
    }
    hydrate(document);
    for (const svg of document.querySelectorAll(".ui-icon[data-theme-icon]")) {
      if (svg.dataset.appliedTheme === theme) continue;
      svg.dataset.appliedTheme = theme;
      const key = svg.dataset.themeIcon;
      const classicMarkup =
        classicIcons[key] || classics.get(key) || classicIcons.star;
      svg.setAttribute("viewBox", "0 0 48 48");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "#794f27");
      svg.setAttribute("stroke-width", "3.5");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.innerHTML =
        theme === "marx" ? marxIcons[key] || classicMarkup : classicMarkup;
    }
    for (const button of document.querySelectorAll("[data-appearance-theme]"))
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.appearanceTheme === theme),
      );
    if (typeof updateWelcomeClock === "function") updateWelcomeClock();
    // Dedicated event is consumed by presentation transports only.
    window.dispatchEvent(
      new CustomEvent("godpower:theme", { detail: { theme, name: name() } }),
    );
  }
  function cancel() {
    if (!active) return;
    const current = active;
    active = null;
    for (const animation of current.animations) animation.cancel();
    current.element.remove();
    current.resolve();
  }
  function set(next, { animate = true } = {}) {
    if (!Object.hasOwn(names, next)) return Promise.resolve({ ok: false });
    cancel();
    theme = next;
    let persisted = true;
    try {
      localStorage.setItem(KEY, JSON.stringify({ schemaVersion: 1, theme }));
    } catch (error) {
      persisted = false;
      window.showToast?.("主题仅在本次生效：界面偏好保存失败");
    }
    const prefs =
      typeof DesktopUI !== "undefined" ? DesktopUI.getPreferences() : {};
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (
      !animate ||
      reduce ||
      prefs.motion === "off" ||
      prefs.motion === "simple" ||
      !document.body.animate
    ) {
      apply();
      return Promise.resolve({ ok: true, persisted });
    }
    const overlay = document.createElement("div");
    overlay.id = "gpThemeTransition";
    overlay.className = "gp-theme-transition";
    overlay.dataset.target = theme;
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-label", "正在切换至" + name());
    const activeEmblem = theme === "marx" ? emblem : classicEmblem;
    overlay.innerHTML = `<div class="gp-theme-ribbon" aria-hidden="true"></div><div class="gp-theme-transition-content">${activeEmblem}<h2>${name()}</h2><p>KNOWLEDGE IS POWER · 知识就是力量</p></div><button type="button" id="gpThemeSkip" class="ui-cinematic-skip">跳过动画</button>`;
    document.body.append(overlay);
    const result = new Promise((resolve) => {
      active = {
        element: overlay,
        animations: [],
        resolve: () => resolve({ ok: true, persisted }),
      };
    });
    const current = active;
    document.getElementById("gpThemeSkip").onclick = cancel;
    apply();
    // A rare theme change earns a short ceremonial reveal; normal use remains instant.
    const motion = overlay.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.24 },
        { opacity: 1, offset: 0.6 },
        { opacity: 0 },
      ],
      { duration: 960, easing: "cubic-bezier(0.23,1,0.32,1)" },
    );
    const content = overlay
      .querySelector(".gp-theme-transition-content")
      .animate(
        [
          { opacity: 0, transform: "translateY(24px) scale(.95)" },
          { opacity: 1, transform: "translateY(0) scale(1)" },
        ],
        { duration: 500, easing: "cubic-bezier(0.23,1,0.32,1)" },
      );
    const ribbon = overlay.querySelector(".gp-theme-ribbon").animate(
      [
        { transform: "translateX(-35%) rotate(-12deg)", opacity: 0 },
        { transform: "translateX(0) rotate(-12deg)", opacity: 1, offset: 0.45 },
        { transform: "translateX(35%) rotate(-12deg)", opacity: 0 },
      ],
      { duration: 960, easing: "cubic-bezier(0.77,0,0.175,1)" },
    );
    current.animations.push(motion, content, ribbon);
    motion.finished
      .then(() => {
        if (active === current) cancel();
      })
      .catch(() => {});
    return result;
  }
  function mount(panel) {
    if (document.getElementById("gpThemeOptions")) return;
    const section = document.createElement("section");
    section.className = "ui-settings-group";
    section.id = "gpThemeOptions";
    section.innerHTML = `<h3>应用主题</h3><p class="ui-muted">立即保存。仅改变外观、名称与图标，不改变比赛规则。</p><div class="gp-theme-options"><button id="gpTheme-classic" type="button" class="gp-theme-card" data-appearance-theme="classic"><span class="gp-theme-swatch">${icon("spark")}</span><span><strong>上帝的力量</strong><small>海岛暖米 · 薄荷青绿</small></span></button><button id="gpTheme-marx" type="button" class="gp-theme-card" data-appearance-theme="marx"><span class="gp-theme-swatch marx">${emblem}</span><span><strong>马克思的力量</strong><small>海岛朱红 · 暖金麦穗</small></span></button></div>`;
    panel.querySelector(".ui-settings-title")?.after(section);
    section.querySelectorAll("[data-appearance-theme]").forEach((button) =>
      button.addEventListener("click", () => {
        void set(button.dataset.appearanceTheme);
      }),
    );
    apply();
  }
  document.documentElement.dataset.theme = theme;
  window.addEventListener("DOMContentLoaded", apply, { once: true });
  window.addEventListener("pagehide", cancel);
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") cancel();
  });
  if (typeof document !== "undefined" && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => hydrate(document), {
      once: true,
    });
  }
  function downloadJson(value, name = "export.json") {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return {
    get: () => theme,
    name,
    icon,
    downloadJson,
    hydrate,
    boot,
    set,
    mount,
    cancel,
    isSwitching: () => !!active,
  };
})();
