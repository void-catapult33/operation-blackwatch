# Operation Blackwatch

An original 3D first-person shooter for Android phones and browsers, made with three.js.

![Mission 1](docs/mission-1.png)

## What is in the game

- 5 story missions and 500 more levels, with a boss every 25 levels
- Coins, a weapon shop, upgrades, and a choice of any two guns
- Friend rooms for up to 4 phones on the same Wi-Fi or hotspot (Android app only)

| Weapons | Friend match |
| --- | --- |
| ![Weapons](docs/weapons.jpg) | ![Friend match](docs/friend-match.jpg) |

## Install on Android

Download [OperationBlackwatch-0.2.0-android.apk](download/OperationBlackwatch-0.2.0-android.apk) and open it on the phone. It needs Android 8 or newer. Install updates over the old version to keep your progress.

## Build

```
python3 build.py
```

This writes `index.html` for browsers and `android/assets/index.html` for the app. Then run `android/build-apk.sh`. The comments at its top list what it needs.

For every update, raise `versionCode` in `android/AndroidManifest.xml` and sign with the same key. The key is not in this repository, and must never be added to it.

## Where things are

- `web/b0_data.js`: story missions, dialogue and difficulty
- `web/d2_ops.js`: the 500 levels and the friend maps
- `web/g_shop.js`: weapon prices, upgrades and the level map
- `web/v_versus.js`: friend matches. Raise `NET_VERSION` when the messages change.
- `android/src/app/blackwatch/game/Link.java`: the Wi-Fi connection between phones

## Privacy

The game has no ads, accounts or tracking. Progress stays on the phone. Friend rooms send the player name and match data only to the other phones on the same local network.

The browser version loads three.js from a public CDN.

## Third-party code

three.js r160, MIT License, in `vendor/`.
