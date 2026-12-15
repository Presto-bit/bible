import 'package:flutter_test/flutter_test.dart';
import 'package:presto_bible/core/device_id.dart';
import 'package:presto_bible/core/gamification.dart';

void main() {
  test('固件 Build.ID 设备号要作废', () {
    expect(isWeakAndroidBuildDeviceId('hw-a-UKQ1.230917.001'), isTrue);
    expect(isWeakAndroidBuildDeviceId('andr-uuid'), isFalse);
    expect(isWeakAndroidBuildDeviceId('hw-i-vendor'), isFalse);
  });

  test('12 月 15 日不出现圣诞横条，12 月 25 日才出现', () {
    expect(currentSeasonalEvents(DateTime(2026, 12, 15)), isEmpty);
    final christmas = currentSeasonalEvents(DateTime(2026, 12, 25));
    expect(christmas, hasLength(1));
    expect(christmas.single.id, 'christmas');
    expect(christmas.single.title, '圣诞 · 道成肉身');
  });

  test('1 月不再整月挂节日横条', () {
    expect(currentSeasonalEvents(DateTime(2026, 1, 6)), isEmpty);
  });

  test('节日横条关闭只记当天', () {
    final today = DateTime(2026, 12, 25);
    final token = seasonalBannerDismissToken('christmas', today);
    expect(token, '2026-12-25:christmas');
    expect(isSeasonalBannerDismissed(token, 'christmas', today), isTrue);
    expect(
      isSeasonalBannerDismissed(token, 'christmas', DateTime(2026, 12, 26)),
      isFalse,
    );
  });
}
