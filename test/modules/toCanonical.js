if (typeof T === 'undefined') require('../setup');

T('toCanonical', function () {

  var i,
    maxFixed = Decimal.maxFixedDigits;

  function t(expected, n, dp, rm) {
    T.assertEqual(expected, new Decimal(n).toCanonical(dp, rm));
  }

  function same(n, dp, rm) {
    var x = new Decimal(n);
    T.assertEqual(x.toFixed(dp, rm), x.toCanonical(dp, rm));
    T.assertEqual(x.toCanonical(dp, rm), Decimal.format(n, dp, rm));
  }

  function tx(fn, msg) {
    T.assertException(fn, msg);
  }

  Decimal.config({
    precision: 20,
    rounding: 4,
    toExpNeg: -9e15,
    toExpPos: 9e15,
    minE: -9e15,
    maxE: 9e15,
    maxFixedDigits: maxFixed
  });

  // Deterministic output: every formatting path returns the identical string.
  same('1.005', 2);
  same('2.675', 2);
  same('-1.005', 2);
  same('123.456', 2);
  same('0.00001', 2);
  same('-0.00001', 0);
  same('2.5', 0);
  same('-2.5', 0);
  same('0.123456789012345678', 2);
  same('-0', 2);
  same('100', 2);
  same('-100.2', 2);

  // Exact decimal places with zero padding.
  t('0.00', '0', 2);
  t('0.00', '-0', 2);
  t('100.00', '100', 2);
  t('0.1000', '0.1', 4);
  t('4', '3.5', 0);
  t('0.010', '0.0098034', 3);

  // Sign rules: genuine negatives keep the minus sign when they round to zero, negative zero
  // never shows one.
  t('-0', '-0.00001', 0);
  t('-0.00', '-0.001', 2);
  t('0.00', '-0.0', 2);
  t('-1', '-0.5', 0);
  t('-12345.68', '-12345.6789', 2);

  // Rounding direction at a tie, half-up (the configured financial default).
  t('1.01', '1.005', 2);
  t('-1.01', '-1.005', 2);
  t('3', '2.5', 0);
  t('-3', '-2.5', 0);

  // The same tie under different rounding modes still matches toFixed for that mode.
  for (i = 0; i <= 8; i++) {
    same('1.005', 2, i);
    same('-1.005', 2, i);
    same('0.125', 2, i);
  }

  // Half-even (banker's rounding) flips the direction based on the preceding digit.
  t('0.12', '0.125', 2, 6);
  t('0.14', '0.135', 2, 6);

  // Non-finite values.
  t('NaN', NaN, 2);
  t('Infinity', Infinity, 2);
  t('-Infinity', -Infinity, 2);

  // Extreme exponents stay compact: fixed-point expansion would be far longer than maxFixed,
  // so canonical exponential notation is returned instead.
  t('1.20e+1000000', '1.2e+1000000', 2);
  t('-3.75e+1000000', '-3.75e+1000000', 2);
  t('0.00', '1.2e-1000000', 2);
  (function () {
    var s = new Decimal('1.2e-1000000').toCanonical(2);
    T.assertEqual('0.00', s);
    // A high enough dp keeps the significant digits, but the leading-zero run exceeds the cap so
    // the result must still collapse to bounded exponential notation rather than a huge string.
    s = new Decimal('1.2e-1000000').toCanonical(1000002);
    T.assertEqual(true, s.indexOf('e') > -1);
    T.assertEqual(true, s.length <= Decimal.maxFixedDigits);
  })();

  // A value whose fixed-point form fits the cap is rendered in fixed-point notation.
  t('120000000000000000000000000000000000000000000000000.00', '1.2e+50', 2);

  // The cap is configurable and honoured by both the instance and static entry points.
  Decimal.config({ maxFixedDigits: 100 });
  T.assertEqual('exp', new Decimal('1.2e+200').toCanonical(2).indexOf('e') > -1 ? 'exp' : 'fixed');
  T.assertEqual('exp', Decimal.format('1.2e+200', 2).indexOf('e') > -1 ? 'exp' : 'fixed');
  T.assertEqual('fixed', new Decimal('1.2e+50').toCanonical(2).indexOf('e') > -1 ? 'exp' : 'fixed');
  Decimal.config({ maxFixedDigits: maxFixed });

  // Default decimal places is 2.
  T.assertEqual('1.01', new Decimal('1.005').toCanonical());
  T.assertEqual('1.01', Decimal.format('1.005'));

  // Argument validation mirrors toFixed.
  tx(function () { new Decimal(1).toCanonical(-1); });
  tx(function () { new Decimal(1).toCanonical(1.5); });
  tx(function () { new Decimal(1).toCanonical(2, 9); });
  tx(function () { Decimal.config({ maxFixedDigits: 0 }); });
  tx(function () { Decimal.config({ maxFixedDigits: 1.5 }); });
  Decimal.config({ maxFixedDigits: maxFixed });
});
