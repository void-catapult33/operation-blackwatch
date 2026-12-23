/* ============================================================
   0. CAMPAIGN DATA: cast, enemies, missions, dialogue, epilogue.
   Edit text and numbers here; the engine below reads this table.
   ============================================================ */
const CAMPAIGN_DATA = {
  title: "OPERATION BLACKWATCH",
  version: "1.0.0",

  // Speaker metadata for HUD radio portraits & subtitle styling
  cast: {
    VANGUARD:   { name: "Sgt. Aris Vance",    callsign: "Vanguard-1", color: "#4ade80" },
    KESTREL6:   { name: "Capt. Marcus Hale",  callsign: "Kestrel-6",  color: "#38bdf8" },
    SABLE:      { name: "Cpl. Elena Rostova", callsign: "Sable",      color: "#c084fc" },
    OVERWATCH:  { name: "Gen. Victor Thorne", callsign: "Overwatch",  color: "#facc15" },
    KOVAC:      { name: "Col. Anton Kovač",   callsign: "Wraith",     color: "#fb923c" },
    LIEUTENANT: { name: "Meridian Officer",   callsign: "Hostile",    color: "#f87171" },
    CERBERUS:   { name: "Cmdr. Cerberus",     callsign: "Cerberus",   color: "#ef4444" },
    NEWS:       { name: "Global Broadcast",   callsign: "News Feed",  color: "#cbd5e1" },
    UNKNOWN:    { name: "Unknown Signal",     callsign: "ENCRYPTED",  color: "#22d3ee" }
  },

  // Reusable enemy templates tuned for mobile 30-60 FPS combat
  enemyArchetypes: {
    patrol_grunt:    { hp: 60,  speed: 2.2, damage: 8,  fireRate: 1.4, range: 28, weapon: "smg",      ai: "patrol", dropChance: 0.30 },
    meridian_rifle:  { hp: 90,  speed: 3.0, damage: 11, fireRate: 1.0, range: 40, weapon: "rifle",    ai: "cover",  dropChance: 0.35 },
    meridian_cqb:    { hp: 110, speed: 3.4, damage: 22, fireRate: 1.6, range: 16, weapon: "shotgun",  ai: "rush",   dropChance: 0.40 },
    rpg_trooper:     { hp: 80,  speed: 2.0, damage: 45, fireRate: 4.5, range: 55, weapon: "rpg",      ai: "hold",   dropChance: 0.50 },
    mg_turret:       { hp: 350, speed: 0.0, damage: 16, fireRate: 0.2, range: 65, weapon: "heavy_mg", ai: "static", weakTo: "grenade", dropChance: 1.0 },
    shadow_commando: { hp: 140, speed: 3.6, damage: 15, fireRate: 0.8, range: 45, weapon: "carbine",  ai: "flank",  dropChance: 0.45 },
    shadow_sniper:   { hp: 85,  speed: 2.4, damage: 35, fireRate: 2.8, range: 85, weapon: "sniper",   ai: "overwatch", laserSight: true, dropChance: 0.50 },
    boss_cerberus:   {
      hp: 1500, speed: 1.8, damage: 14, fireRate: 0.15, range: 45,
      weapon: "rotary_cannon", ai: "boss_juggernaut", weakpoint: "shoulder_vents",
      phases: [
        { hpThreshold: 1.0, behavior: "suppress_advance", smokeGrenades: false },
        { hpThreshold: 0.5, behavior: "smoke_and_flank",  smokeGrenades: true  }
      ]
    }
  },

  // Each mission may have a "challenge" block. Leave a value out to keep it normal.
  //   hp, bossHp, damage: multipliers    react, error: lower means faster, more accurate enemies
  //   shooters: extra enemies allowed to fire at once    crowd: wave size multiplier
  //   active: extra enemies alive at once    regenDelay, regenRate: seconds, health per second
  missions: [
    // ---------------- MISSION 1: NIGHTFALL BREACH ----------------
    {
      id: "m1_nightfall", number: 1, title: "NIGHTFALL BREACH",
      location: "Relay Outpost 4 — Eastern Frontier", timeOfDay: "00:40 HRS",
      loadout: ["suppressed_rifle", "suppressed_pistol", "frag_grenade"],
      environment: {
        skyColor: "#060b14", fogColor: "#0a1322", fogDensity: 0.028, ambientLight: 0.25,
        directionalLight: { color: "#7aa2f7", intensity: 0.6 },
        weather: "heavy_rain", postTint: "night_blue", mobileMaxActiveEnemies: 6
      },
      challenge: { label: "Normal" },
      briefing: {
        speaker: "OVERWATCH",
        text: "Six hours ago, an Iron Meridian strike team seized Relay Outpost 4 and stole the AEGIS-9 override keys. If Kovač flips that grid against the northern border, missiles fly by sunrise. Officially, Task Force Kestrel isn't in this country. Go dark, grab the drive, leave no trace."
      },
      objectives: [
        { id: "m1_obj1", type: "reach_zone", targetCount: 1, stealthBonus: true, label: "Infiltrate outer perimeter undetected", zone: "courtyard_entry" },
        { id: "m1_obj2", type: "interact", targetCount: 3, stealthBonus: true, label: "Disable Radar Jammers (0/3)", targets: ["jammer_west", "jammer_tower", "jammer_depot"] },
        { id: "m1_obj3", type: "interact", targetCount: 1, stealthBonus: false, label: "Breach Bunker & extract AEGIS-9 Cipher Drive", targets: ["bunker_terminal"] },
        { id: "m1_obj4", type: "survive_and_extract", targetCount: 1, label: "Fight through QRF and reach cliffside extraction", zone: "cliff_lz" }
      ],
      waves: [
        { id: "m1_w1", trigger: "mission_start", spawns: [{ type: "patrol_grunt", count: 4, zone: "courtyard" }, { type: "patrol_grunt", count: 2, zone: "watchtower" }] },
        { id: "m1_w2", trigger: "obj_complete:m1_obj2", spawns: [{ type: "meridian_rifle", count: 3, zone: "bunker_hall" }] },
        { id: "m1_w3", trigger: "obj_complete:m1_obj3", spawns: [{ type: "meridian_rifle", count: 5, zone: "main_gate" }, { type: "meridian_cqb", count: 3, zone: "main_gate" }] }
      ],
      dialogueTriggers: [
        { trigger: "mission_start", delay: 1.5, speaker: "KESTREL6", text: "Rain's masking our footsteps. Suppressors on, Vanguard. Drop those three jammers before we crack the bunker." },
        { trigger: "mission_start", delay: 7.0, speaker: "SABLE", text: "Thermal's picking up two patrols near the fuel depot. Take the high catwalk if you want clean angles." },
        { trigger: "obj_complete:m1_obj2", delay: 0.8, speaker: "SABLE", text: "Signal's clear. Bunker blast door is unlocked—wait... that's weird. Somebody's already inside the mainframe." },
        { trigger: "obj_complete:m1_obj2", delay: 6.2, speaker: "KESTREL6", text: "Move, Vanguard! Breach that door now!" },
        { trigger: "obj_complete:m1_obj3", delay: 0.5, speaker: "SABLE", text: "The drive's empty. Someone wiped it thirty seconds ago via remote uplink." },
        { trigger: "obj_complete:m1_obj3", delay: 4.5, speaker: "KESTREL6", text: "Kovač?" },
        { trigger: "obj_complete:m1_obj3", delay: 6.0, speaker: "SABLE", text: "No, Marcus... the wipe command used an Allied Command encryption key." },
        { trigger: "obj_complete:m1_obj3", delay: 10.0, speaker: "OVERWATCH", sfx: "radio_static_cut", text: "Kestrel-6, hostile QRF inbound on your position. Forget the logs—grab the hardware and get to extraction. That's an order." },
        { trigger: "obj_complete:m1_obj3", delay: 16.5, speaker: "KESTREL6", sfx: "alarm_klaxon", text: "Vanguard, eyes up—hostiles pouring through the main gate! Light 'em up and push to the ridge!" }
      ]
    },
    // ---------------- MISSION 2: BROKEN BRIDGE ----------------
    {
      id: "m2_bridge", number: 2, title: "BROKEN BRIDGE",
      location: "Kargrad Border District", timeOfDay: "14:15 HRS",
      loadout: ["assault_rifle", "tactical_pistol", "frag_grenade"],
      environment: {
        skyColor: "#8c9aa8", fogColor: "#9e988d", fogDensity: 0.016, ambientLight: 0.55,
        directionalLight: { color: "#fff1d6", intensity: 1.2 },
        weather: "floating_ash", postTint: "warm_desaturated", mobileMaxActiveEnemies: 7
      },
      challenge: { label: "Hard", react: 0.95, damage: 1.05 },
      briefing: {
        speaker: "OVERWATCH",
        text: "Sable's hardware trace paid off. Kovač's lieutenant is moving the live AEGIS-9 core across the Kargrad bridge in an armored convoy. Stop that truck. I want the core intact and the lieutenant breathing."
      },
      objectives: [
        { id: "m2_obj1", type: "eliminate", targetCount: 8, label: "Clear Iron Meridian ambush in Market Square" },
        { id: "m2_obj2", type: "destroy", targetCount: 1, label: "Destroy Armored MG Turret Nest blocking the bridge", targets: ["bridge_turret_01"] },
        { id: "m2_obj3", type: "reach_zone", targetCount: 1, label: "Push across Broken Bridge to the armored convoy", zone: "convoy_wreck" },
        { id: "m2_obj4", type: "escape_timer", timerSeconds: 12, label: "ESCAPE THE UAV AIRSTRIKE — Run off the bridge!", zone: "bridge_south_exit" }
      ],
      waves: [
        { id: "m2_w1", trigger: "mission_start", spawns: [{ type: "meridian_rifle", count: 6, zone: "market_square" }, { type: "rpg_trooper", count: 2, zone: "market_balcony" }] },
        { id: "m2_w2", trigger: "obj_complete:m2_obj1", spawns: [{ type: "mg_turret", count: 1, zone: "bridge_entry" }, { type: "meridian_rifle", count: 4, zone: "bridge_bus_flank" }] },
        { id: "m2_w3", trigger: "obj_complete:m2_obj2", spawns: [{ type: "meridian_cqb", count: 3, zone: "bridge_mid" }, { type: "meridian_rifle", count: 4, zone: "convoy_wreck" }] }
      ],
      dialogueTriggers: [
        { trigger: "mission_start", delay: 1.2, speaker: "KESTREL6", text: "Stealth is out the window, Vanguard. Stay low, use the concrete barriers, and watch the second-story windows." },
        { trigger: "mission_start", delay: 6.5, speaker: "SABLE", text: "I've got overwatch from the bell tower. Marking RPG teams on your HUD—keep moving." },
        { trigger: "obj_complete:m2_obj1", delay: 1.0, speaker: "KESTREL6", text: "Heavy turret locking down the bridge deck! Don't peek down the center—flank left through the wrecked bus and cook a frag!" },
        { trigger: "obj_complete:m2_obj3", delay: 0.5, speaker: "KESTREL6", text: "Where is the AEGIS core?! Talk!" },
        { trigger: "obj_complete:m2_obj3", delay: 3.0, speaker: "LIEUTENANT", text: "Check the manifest, American... we didn't steal the core. Your general paid us to stage the heist. You came here to bury the witnesses." },
        { trigger: "obj_complete:m2_obj3", delay: 9.5, speaker: "OVERWATCH", sfx: "uav_lock_tone", text: "Kestrel-6, clear the bridge immediately! Danger close—UAV strike inbound on the convoy!" },
        { trigger: "obj_complete:m2_obj3", delay: 14.0, speaker: "KESTREL6", text: "Belay that order! We have the prisoner alive! Overwatch, abort—ABORT!" },
        { trigger: "obj_complete:m2_obj3", delay: 17.5, speaker: "SABLE", sfx: "missile_whistle", text: "Vanguard, RUN! Missile's ten seconds out!" }
      ]
    },
    // ---------------- MISSION 3: DEAD FREQUENCY ----------------
    {
      id: "m3_oilrig", number: 3, title: "DEAD FREQUENCY",
      location: "North Sea Offshore Relay Rig", timeOfDay: "19:50 HRS",
      loadout: ["carbine_holo", "combat_shotgun", "frag_grenade"],
      environment: {
        skyColor: "#141923", fogColor: "#1e2736", fogDensity: 0.025, ambientLight: 0.30,
        directionalLight: { color: "#ff9e64", intensity: 0.7 },
        weather: "storm_rain", postTint: "teal_orange", mobileMaxActiveEnemies: 7
      },
      challenge: { label: "Hard", react: 0.85, error: 0.9, damage: 1.1, shooters: 1 },
      briefing: {
        speaker: "KESTREL6",
        text: "Overwatch doesn't know we're here. Sable traced the bridge payout to Kovač's offshore relay rig. We go in silent, get the truth straight from Kovač, and expose whoever's pulling the strings."
      },
      objectives: [
        { id: "m3_obj1", type: "reach_zone", targetCount: 1, label: "Assault lower rig deck and breach refinery corridors", zone: "refinery_airlock" },
        { id: "m3_obj2", type: "interact", targetCount: 1, label: "Disable automated deck defenses in Control Tower", targets: ["control_console"] },
        { id: "m3_obj3", type: "reach_zone", targetCount: 1, label: "Confront Col. Anton Kovač in the Server Vault", zone: "server_vault" },
        { id: "m3_obj4", type: "escape_timer", timerSeconds: 60, label: "Retrieve drive & fight Shadow Division to the escape boat!", zone: "zodiac_dock" }
      ],
      waves: [
        { id: "m3_w1", trigger: "mission_start", spawns: [{ type: "meridian_cqb", count: 4, zone: "lower_deck" }, { type: "meridian_rifle", count: 3, zone: "catwalks" }] },
        { id: "m3_w2", trigger: "obj_complete:m3_obj1", spawns: [{ type: "meridian_cqb", count: 4, zone: "refinery_corridor" }, { type: "meridian_rifle", count: 3, zone: "control_tower" }] },
        { id: "m3_w3", trigger: "dialogue:m3_ambush", spawns: [{ type: "shadow_commando", count: 6, zone: "vault_skylights" }, { type: "shadow_commando", count: 5, zone: "escape_stairwell" }] }
      ],
      dialogueTriggers: [
        { trigger: "mission_start", delay: 1.5, speaker: "SABLE", text: "Comms are encrypted off the HQ network. Watch the metal walkways—rain's killing visibility, and Meridian's running shotguns indoors." },
        { trigger: "mission_start", delay: 7.5, speaker: "KESTREL6", text: "Stay tight on me, Vanguard. Clear every corner." },
        { trigger: "obj_complete:m3_obj3", delay: 0.5, speaker: "KOVAC", text: "Lower your rifle, Captain Hale. If I wanted you dead, I'd have sunk your boat a mile out." },
        { trigger: "obj_complete:m3_obj3", delay: 5.5, speaker: "KESTREL6", text: "Give me one reason not to put a round between your eyes." },
        { trigger: "obj_complete:m3_obj3", delay: 8.5, speaker: "KOVAC", text: "Play file zero-nine." },
        { trigger: "obj_complete:m3_obj3", delay: 10.5, speaker: "OVERWATCH", sfx: "audio_log_beep", text: "[RECORDING] Make the border attack look authentic, Anton. Once AEGIS-9 fires on our own forward base, Congress hands me emergency command. Eliminate Task Force Kestrel on the rig." },
        { trigger: "obj_complete:m3_obj3", delay: 20.0, speaker: "SABLE", text: "Marcus... that's Thorne. He's setting up a false-flag attack at dawn." },
        { trigger: "obj_complete:m3_obj3", delay: 24.0, speaker: "OVERWATCH", sfx: "pa_feedback", emitEvent: "dialogue:m3_ambush", text: "[RIG PA] Disappointing, Marcus. You always asked too many questions. Shadow Division—weapons free. Leave no one breathing." },
        { trigger: "obj_complete:m3_obj3", delay: 30.5, speaker: "KESTREL6", sfx: "glass_shatter_shot", text: "They're US black-ops! Vanguard, get the drive off the console! I'll hold the stairwell!" },
        { trigger: "obj_complete:m3_obj3", delay: 35.5, speaker: "SABLE", sfx: "klaxon_urgent", text: "Cruise missiles locked onto the rig! Sixty seconds to impact—get to the escape boat NOW!" }
      ]
    },
    // ---------------- MISSION 4: ASHES OF THE WATCH ----------------
    {
      id: "m4_forest", number: 4, title: "ASHES OF THE WATCH",
      location: "Northern Pine Ridge & Abandoned Airfield", timeOfDay: "05:30 HRS",
      loadout: ["marksman_rifle", "suppressed_pistol", "frag_grenade"],
      environment: {
        skyColor: "#6e7c85", fogColor: "#8a99a4", fogDensity: 0.032, ambientLight: 0.45,
        directionalLight: { color: "#ffd8a8", intensity: 0.85 },
        weather: "morning_mist", postTint: "cold_gray_gold", mobileMaxActiveEnemies: 6
      },
      challenge: { label: "Extreme", hp: 1.15, damage: 1.15, react: 0.72, error: 0.8, shooters: 1, crowd: 1.35, active: 2, regenDelay: 5, regenRate: 20 },
      briefing: {
        speaker: "KESTREL6",
        text: "Every satellite in the hemisphere is hunting us, Vanguard. Thorne's launching the false-flag strikes from an underground command bunker—the Deep Vault. You hit the airfield, grab the bunker key from his logistics officer, and we end this tonight."
      },
      objectives: [
        { id: "m4_obj1", type: "eliminate", targetCount: 3, label: "Eliminate Shadow Division Forward Sniper Teams (0/3)", targetType: "shadow_sniper" },
        { id: "m4_obj2", type: "interact", targetCount: 1, label: "Steal Deep Vault Access Key from Airfield Hangar", targets: ["hangar_keycard"] },
        { id: "m4_obj3", type: "destroy", targetCount: 1, label: "Destroy Mobile Comms Jammer on the tarmac", targets: ["mobile_jammer"] },
        { id: "m4_obj4", type: "survive_and_extract", targetCount: 1, label: "Break through counter-ambush and escape the airfield", zone: "forest_extraction_road" }
      ],
      waves: [
        { id: "m4_w1", trigger: "mission_start", spawns: [{ type: "shadow_sniper", count: 3, zone: "treeline_ridge" }, { type: "shadow_commando", count: 3, zone: "creek_patrol" }] },
        { id: "m4_w2", trigger: "obj_complete:m4_obj1", spawns: [{ type: "shadow_commando", count: 5, zone: "airfield_hangars" }] },
        { id: "m4_x1", trigger: "obj_complete:m4_obj2", spawns: [{ type: "shadow_sniper", count: 2, zone: "airfield_overwatch" }] },
        { id: "m4_w3", trigger: "obj_complete:m4_obj3", spawns: [{ type: "shadow_commando", count: 6, zone: "tarmac_flank" }, { type: "rpg_trooper", count: 1, zone: "control_shack" }] }
      ],
      dialogueTriggers: [
        { trigger: "mission_start", delay: 1.5, speaker: "SABLE", text: "Red lasers in the treeline—Shadow Division recon teams. Don't trade shots at range; use the fog, flank through the creek bed, and take them down close." },
        { trigger: "obj_complete:m4_obj2", delay: 0.8, speaker: "SABLE", text: "Got the Vault coordinates! It's buried under the old dam twelve miles east—wait... movement outside the safehouse!" },
        { trigger: "obj_complete:m4_obj2", delay: 6.5, speaker: "KESTREL6", sfx: "distant_gunfire_radio", text: "Shadow Division found us! Five—no, ten tangos breaching the front gate!" },
        { trigger: "obj_complete:m4_obj2", delay: 11.0, speaker: "SABLE", text: "Marcus, get to the back tunnel! I'm grabbing the decryptor!" },
        { trigger: "obj_complete:m4_obj2", delay: 14.5, speaker: "KESTREL6", text: "Door won't hold 'em both, Elena! Take the truck and meet Vanguard at the dam!" },
        { trigger: "obj_complete:m4_obj2", delay: 18.5, speaker: "SABLE", text: "Marcus, don't—" },
        { trigger: "obj_complete:m4_obj2", delay: 20.5, speaker: "KESTREL6", sfx: "breach_explosion_flatline", text: "Vanguard... finish the mission. Make sure the world hears the truth. Kestrel-6... signing off." }
      ]
    },
    // ---------------- MISSION 5: THE DEEP VAULT ----------------
    {
      id: "m5_vault", number: 5, title: "THE DEEP VAULT",
      location: "Hydroelectric Dam Sub-Level 04", timeOfDay: "06:10 HRS",
      loadout: ["heavy_assault_rifle", "tactical_pistol", "frag_grenade"],
      environment: {
        skyColor: "#0d0404", fogColor: "#1f0808", fogDensity: 0.022, ambientLight: 0.28,
        directionalLight: { color: "#ff3b3b", intensity: 0.9 },
        weather: "vent_steam", postTint: "emergency_red", mobileMaxActiveEnemies: 6
      },
      challenge: { label: "Extreme", hp: 1.2, bossHp: 1.6, damage: 1.25, react: 0.7, error: 0.8, shooters: 2, crowd: 1.35, active: 2, regenDelay: 5.5, regenRate: 18 },
      briefing: {
        speaker: "SABLE",
        text: "Ten minutes until Thorne fires AEGIS-9 on our own border garrison and blames the east. No more stealth, Aris. Everything we have—right through the front door. For Marcus."
      },
      objectives: [
        { id: "m5_obj1", type: "reach_zone", targetCount: 1, label: "Breach spillway and fight to the AEGIS-9 Core Chamber", zone: "core_chamber_entry" },
        { id: "m5_obj2", type: "boss", targetCount: 1, label: "Defeat Commander 'Cerberus' (Aim for shoulder vents)", targetType: "boss_cerberus" },
        { id: "m5_obj3", type: "timed_interact", timerSeconds: 300, label: "Reach Launch Deck, neutralize Gen. Thorne & hit Kill-Switch", targets: ["thorne_standoff", "aegis_killswitch"] }
      ],
      waves: [
        { id: "m5_w1", trigger: "mission_start", spawns: [{ type: "shadow_commando", count: 6, zone: "bunker_corridor" }] },
        { id: "m5_w2", trigger: "obj_complete:m5_obj1", spawns: [{ type: "boss_cerberus", count: 1, zone: "core_elevator" }, { type: "shadow_commando", count: 2, zone: "server_pillars" }] },
        { id: "m5_x1", trigger: "obj_complete:m5_obj2", spawns: [{ type: "shadow_commando", count: 4, zone: "launch_guard" }] },
        { id: "m5_w3", trigger: "boss_phase:2", spawns: [{ type: "shadow_commando", count: 3, zone: "core_catwalk" }] }
      ],
      dialogueTriggers: [
        { trigger: "mission_start", delay: 1.5, speaker: "OVERWATCH", sfx: "pa_echo", text: "Still standing, Sergeant Vance? Impressive. One controlled crisis unites a nation for fifty years. Lay down your weapon." },
        { trigger: "mission_start", delay: 8.5, speaker: "SABLE", text: "Don't answer him, Aris. Marcus already did. Keep moving." },
        { trigger: "obj_complete:m5_obj1", delay: 0.8, speaker: "SABLE", sfx: "heavy_elevator_thud", text: "Heavy contact! Exo-armored Juggernaut stepping out of the elevator—callsign Cerberus! Aim for the glowing cooling vents on his shoulders when he reloads!" },
        { trigger: "obj_complete:m5_obj1", delay: 7.5, speaker: "CERBERUS", sfx: "helmet_vocoder", text: "Task Force Kestrel terminates here." },
        { trigger: "boss_phase:2", delay: 0.5, speaker: "SABLE", sfx: "smoke_hiss", text: "His armor's cracked! He's tossing smoke—keep moving behind the server pillars and finish him!" },
        { trigger: "zone_enter:launch_deck", delay: 0.4, speaker: "OVERWATCH", text: "History isn't written by soldiers who follow rules, Sergeant. It's written by men willing to pull the trigger first. If you stop that clock, you'll still die a traitor." },
        { trigger: "zone_enter:launch_deck", delay: 8.0, speaker: "SABLE", text: "Uplink's live across every allied and press frequency, Aris! Take the shot and hit the kill-switch!" },
        { trigger: "mission_end", delay: 1.5, speaker: "NEWS", sfx: "broadcast_chime", text: "...leaked military recordings confirm Joint Operations Commander Victor Thorne orchestrated the AEGIS-9 crisis... charges against Task Force Kestrel have been formally sealed..." },
        { trigger: "mission_end", delay: 10.5, speaker: "SABLE", text: "The brass buried the file. No medals. No parade. Just like Marcus always said." }
      ]
    }
  ],

  // Post-credits sequel hook
  epilogue: {
    delayAfterCredits: 3.0,
    hudOverlayText: "SIGNAL ORIGIN: UNKNOWN — KESTREL-6 ONLINE",
    lines: [
      { delay: 0.5, speaker: "UNKNOWN", sfx: "shortwave_static_lock", text: "Vanguard... Sable... if you're still monitoring channel four... Thorne wasn't at the top of the chain. Pack your gear. We're not done yet." }
    ]
  }
};

