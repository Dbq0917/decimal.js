if (typeof T === 'undefined') require('../setup');

// Regression tests for the fast exact base-conversion path used by
// toBinary / toOctal / toHex (the convertBase layer). The outputs must be
// character-for-character identical to a direct arbitrary-precision reference,
// including for very long integers, signs, +/-0, leading/trailing zeros and
// exponent notation inputs.
T('toBaseFast', function () {

  var bigInt = typeof BigInt === 'function' ? BigInt : null;

  Decimal.config({
    precision: 10000,
    rounding: 4,
    toExpNeg: -9e15,
    toExpPos: 9e15,
    minE: -9e15,
    maxE: 9e15
  });

  var PREFIX = { 2: '0b', 8: '0o', 16: '0x' };
  var METHOD = { 2: 'toBinary', 8: 'toOctal', 16: 'toHex' };
  var BASES = [2, 8, 16];

  function checkInteger(input, magnitude, negative) {
    var value = bigInt(magnitude);
    BASES.forEach(function (base) {
      var expected = (negative ? '-' : '') + PREFIX[base] + value.toString(base);
      T.assertEqual(expected, new Decimal(input)[METHOD[base]]());
    });
  }

  // Fixed edge vectors, including the 20-something-digit order-number shape and
  // the sign/zero/leading/trailing-zero spellings.
  T.assertEqual('0b0', new Decimal('0').toBinary());
  T.assertEqual('0o0', new Decimal('0').toOctal());
  T.assertEqual('0x0', new Decimal('0').toHex());
  T.assertEqual('-0b0', new Decimal('-0').toBinary());
  T.assertEqual('-0o0', new Decimal('-0').toOctal());
  T.assertEqual('-0x0', new Decimal('-0').toHex());
  T.assertEqual('-0b0', new Decimal('-000').toBinary());
  T.assertEqual('-0x0', new Decimal('-000').toHex());

  T.assertEqual(
    '0b101001110010100101010011101100111001101001100111101111111000101011011111000010011111',
    new Decimal('12630360807685587318206623').toBinary());
  T.assertEqual(
    '0xab54a98ceb1f0ad2',
    new Decimal('00000012345678901234567890').toHex());
  T.assertEqual(
    '0o1255245230635307605322',
    new Decimal('00000012345678901234567890').toOctal());
  T.assertEqual(
    '0x3fd35eb6d797a91be38f0a8',
    new Decimal('1234567890123456789012345000').toHex());
  T.assertEqual(
    '0o776465726665713651067616170250',
    new Decimal('1234567890123456789012345000').toOctal());
  T.assertEqual(
    '0x84595161401484a000000',
    new Decimal('1e25').toHex());
  T.assertEqual(
    '0o4105452130240024411200000000',
    new Decimal('1e25').toOctal());

  if (!bigInt) return;

  // Deterministic pseudo-random decimal integers, compared with the native
  // arbitrary-precision reference across all three output bases.
  var seed = 20261208;
  function rnd() {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x80000000;
  }
  function ri(n) { return (rnd() * n) | 0; }
  function digits(len) {
    var s = String(1 + ri(9));
    for (var i = 1; i < len; i++) s += String(ri(10));
    return s;
  }

  for (var i = 0; i < 120; i++) {
    var len = 1 + ri(260);
    var body = '0'.repeat(ri(6)) + digits(len) + '0'.repeat(ri(12));
    var magnitude = body.replace(/^0+/, '') || '0';
    checkInteger(body, magnitude, false);
    if (rnd() < 0.6) checkInteger('-' + body, magnitude, true);
  }

  // Exponent notation inputs that resolve to an integer, including a dotted
  // mantissa whose exponent moves the point past the end of the digits.
  for (var e = 0; e < 60; e++) {
    var d = digits(1 + ri(80));
    var exp = ri(120);
    var expanded = d + '0'.repeat(exp);
    checkInteger(d + 'e' + exp, expanded, false);
    if (rnd() < 0.5) checkInteger('-' + d + 'E+' + exp, expanded, true);

    var shift = ri(d.length + 60);
    var mantissa = d.charAt(0) + '.' + d.slice(1);
    checkInteger(mantissa + 'e' + (shift + d.length - 1), d + '0'.repeat(shift), false);
  }

  // Very long integers exercise the linear fast path rather than the old
  // digit-at-a-time quadratic conversion.
  var longDigits = digits(1200);
  checkInteger(longDigits, longDigits, false);
  checkInteger('-' + longDigits + '000', longDigits + '000', true);
  var nineThousand = new Array(1001).join('9');
  checkInteger(nineThousand, nineThousand, false);
  checkInteger('-123456789012345678901234567890000', '123456789012345678901234567890000', true);

  // The exponent-suffix forms (with an explicit significant-digit argument) also
  // route through convertBase, including the base-2 to hex/octal regrouping.
  T.assertEqual('0b1p+53', new Decimal('9007199254740992').toBinary(40, 4));
  T.assertEqual('0x1.8p+8', new Decimal('384').toHex(40, 4));
  T.assertEqual('0o1.556p-1', new Decimal('0.857421875').toOctal(9, 4));
  T.assertEqual('0b1p+3000', new Decimal('0b1' + new Array(3001).join('0')).toBinary(40, 4));
});
