/// 设备级标识：安装级 UUID（安卓）/ iOS identifierForVendor + 服务端绑定。
///
/// 安卓旧版误用 `AndroidDeviceInfo.id`（即 `Build.ID`，同一固件全体手机相同）。
/// 服务端按这个值找回账号，于是同系统的「新用户」会进到第一个绑上的账号
/// （表现就是用户名都是那一个人，例如「晓庆」）。`hw-a-` 前缀一律作废，改安装级 UUID。
library;

import 'dart:convert';
import 'dart:io' show Platform;

import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

import 'user_code.dart';

/// `hw-a-` 是固件 Build.ID，不是这台手机的编号。
bool isWeakAndroidBuildDeviceId(String id) => id.startsWith('hw-a-');

class DeviceIdentity {
  DeviceIdentity(this._prefs);

  static const _deviceKey = 'presto_device_id';
  static const _guestKey = 'presto_guest_id';
  static const _mapKey = 'presto_device_guest_map';
  static final _secure = FlutterSecureStorage();

  final SharedPreferences _prefs;
  Future<void>? _retireFuture;

  Future<String> _iosVendorDeviceId() async {
    try {
      if (!Platform.isIOS) return '';
      final i = await DeviceInfoPlugin().iosInfo;
      final v = i.identifierForVendor;
      if (v != null && v.isNotEmpty) return 'hw-i-$v';
    } catch (_) {
      /* 模拟器或权限异常 */
    }
    return '';
  }

  String _newInstallDeviceId() => 'andr-${const Uuid().v4()}';

  /// 丢掉撞号的固件设备号，并清掉因此绑上的本地会话。
  /// 原账号仍在服务端，用用户名或手机号 + 密码登录即可回来。
  Future<void> _retireWeakAndroidBuildId() {
    return _retireFuture ??= _retireWeakAndroidBuildIdBody();
  }

  Future<void> _retireWeakAndroidBuildIdBody() async {
    var d = await _secure.read(key: _deviceKey);
    if (d == null || d.isEmpty) d = _prefs.getString(_deviceKey);
    if (d == null || !isWeakAndroidBuildDeviceId(d)) return;
    await _secure.delete(key: _deviceKey);
    await _prefs.remove(_deviceKey);
    await _prefs.remove(_guestKey);
    await _prefs.remove('presto_user_id');
    await _secure.delete(key: 'auth_token');
    await _prefs.remove('onboarding_name');
    final map = _readMap()
      ..removeWhere((k, _) => isWeakAndroidBuildDeviceId(k));
    await _writeMap(map);
  }

  Future<String> getDeviceId() async {
    await _retireWeakAndroidBuildId();
    var d = await _secure.read(key: _deviceKey);
    if (d == null || d.isEmpty) {
      d = _prefs.getString(_deviceKey);
    }
    if (d != null && isWeakAndroidBuildDeviceId(d)) d = null;
    if (d == null || d.isEmpty) {
      d = await _iosVendorDeviceId();
      if (d.isEmpty) d = _newInstallDeviceId();
      await _secure.write(key: _deviceKey, value: d);
      await _prefs.setString(_deviceKey, d);
    }
    return d;
  }

  Map<String, String> _readMap() {
    try {
      final raw = _prefs.getString(_mapKey);
      if (raw == null || raw.isEmpty) return {};
      final m = jsonDecode(raw) as Map<String, dynamic>;
      return m.map((k, v) => MapEntry(k, '$v'));
    } catch (_) {
      return {};
    }
  }

  Future<void> _writeMap(Map<String, String> map) async {
    await _prefs.setString(_mapKey, jsonEncode(map));
  }

  String? _boundGuestId(String deviceId) {
    final g = _readMap()[deviceId];
    if (g != null && UserCode.isUserCode(g)) return g;
    return null;
  }

  Future<void> bindGuestId(String guestCode) async {
    if (!UserCode.isUserCode(guestCode)) return;
    final deviceId = await getDeviceId();
    final map = _readMap();
    map[deviceId] = guestCode;
    await _writeMap(map);
    await _prefs.setString(_guestKey, guestCode);
  }

  /// 读取或生成设备绑定的 8 位用户 ID（保留历史 10 位）。
  Future<String> resolveGuestId() async {
    await _retireWeakAndroidBuildId();
    final existing = _prefs.getString(_guestKey);
    if (existing != null && UserCode.isUserCode(existing)) {
      await bindGuestId(existing);
      return existing;
    }
    final deviceId = await getDeviceId();
    final bound = _boundGuestId(deviceId);
    if (bound != null) {
      await _prefs.setString(_guestKey, bound);
      return bound;
    }
    final code = UserCode.deviceIdToUserCode(deviceId);
    await bindGuestId(code);
    return code;
  }
}
