// Self-contained ES module adapted from Wiebke/TangramGenerator (MIT License)
import { TANGRAM_PUZZLES } from './puzzles.js';
// Copyright (c) 2019 Wiebke Köpp - see LICENSE in this directory.
/* eslint-disable */

let generating = false;
let nextRandom = () => Math.random();

function withSeededRandom(seed, fn) {
  let state = (seed >>> 0) || 1;
  const prev = nextRandom;
  nextRandom = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    nextRandom = prev;
  }
}

// === helpers.js ===
/* generating variable -> True if still in generating process */
generating = false;
var evalMode = false;

/* Conversion between different angle systems */
var toRadians = function (degrees) {
    return degrees * Math.PI / 180.0;
};

var toDegrees = function (radians) {
    return radians * 180.0 / Math.PI;
};

/* Transform angle to that it falls in the interval [0;360] */
var clipAngle = function (angle) {
    if (angle < 0) {
        while (angle < 0) {
            angle += 360;
        }
    } else if (angle >= 360) {
        while (angle >= 360) {
            angle -= 360;
        }
    }
    return angle;
};

/* Comparison of to Numbers taking into account precision */

/* Returns true, if the absolute error between two given doubles is smaller than a
 * set threshold */
var numberEq = function (a, b) {
    return Math.abs(a - b) < 0.000000000001;
};

/* Returns true, if the absolute error between two given doubles is smaller than a
 * given range */
var numberRange = function (a, b, range) {
    return Math.abs(a - b) < range;
};

/* Returns true, if the two given numbers are not within a a set threshold of
 * each other */
var numberNEq = function (a, b) {
    return !numberEq(a, b);
};

/* Cross product in 3D */
var crossProduct3D = function (a, b) {
    if (a.length != 3 || b.length != 3) {
        return [0, 0, 0];
    }
    var result = [];
    result[0] = a[1] * b[2] - a[2] * b[1];
    result[1] = a[2] * b[0] - a[0] * b[2];
    result[2] = a[0] * b[1] - a[1] * b[0];
    return result;
};

/* Shuffle an array, algorithm based on Fisher-Yates-Shuffle */
var shuffleArray = function (array) {
    var elementsLeft = array.length;
    var elementCopy, index;
    /* while there are still element left */
    while (elementsLeft) {
        /* Pick one of the remaining elements (index between 0 and elementsLeft -1 */
        index = Math.floor(nextRandom() * elementsLeft);
        elementsLeft--;
        /* Switch the chosen element with the one at index elementsLeft, this
         * results in filling the array with randomly chosen elements from the back */
        elementCopy = array[elementsLeft];
        array[elementsLeft] = array[index];
        array[index] = elementCopy;
    }
    return array;
};

/* Eliminate duplicates in an array, based on a given compare function */
var eliminateDuplicates = function (array, compareFunction, keepDoubles) {
    array = array.sort(compareFunction);
    var newArray = [array[0]];
    for (var index = 1; index < array.length; index++) {
        newArray.push(array[index]);
        if (compareFunction(array[index], array[index - 1]) === 0) {
            newArray.pop();
            /* Throw the other part of the duplicate away as well */
            if (!keepDoubles) {
                newArray.pop();
            }
        }
    }
    return newArray;
};

/* Check if two array have equal content, based on a given compare function */
var arrayEq = function (arrayA, arrayB, compareFunction) {
    if (arrayA.length != arrayB.length) {
        return false;
    }
    arrayA = arrayA.slice(0).sort(compareFunction);
    arrayB = arrayB.slice(0).sort(compareFunction);
    for (var index = 0; index < arrayA.length; index++) {
        if (compareFunction(arrayA[index], arrayB[index]) != 0) {
            return false;
        }
    }
    return true;
};

/* Count the number of unique elements in an array, based on a given compare
 * function */
var numUniqueElements = function (array, compareFunction) {
    var unique = eliminateDuplicates(array.slice(0), compareFunction, true);
    return array.length;
};





// === intadjoinsqrt2.js ===
/**
 * Class for numbers in the ring of integers adjoined square root of 2
 */

/* Constructor */
function IntAdjoinSqrt2(coeffInt, coeffSqrt) {
    this.coeffInt = coeffInt;
    this.coeffSqrt = coeffSqrt;
}

/* Duplication */
IntAdjoinSqrt2.prototype.dup = function () {
    return new IntAdjoinSqrt2(this.coeffInt, this.coeffSqrt);
};

/* Conversion */
IntAdjoinSqrt2.prototype.toFloat = function () {
    return this.coeffInt + this.coeffSqrt * Math.SQRT2;
};

/* Checking if this number is equal to another one, in generating only whole
 * numbers are used === can be used for comparison */
IntAdjoinSqrt2.prototype.eq = function (other) {
    if (generating) {
        return this.coeffInt === other.coeffInt && this.coeffSqrt === other.coeffSqrt;
    } else {
        return numberEq(this.coeffInt, other.coeffInt) && numberEq(this.coeffSqrt, other.coeffSqrt);
    }
};

/* Check if two numbers have the same sign */
IntAdjoinSqrt2.prototype.sameSign = function (other) {
    var zero = new IntAdjoinSqrt2(0,0);
    return zero.compare(this) === zero.compare(other);
};

/* Compare this number to another one, returns 0 is the numbers are equal, -1 is
 * this number is smaller than the other one and 1, if this one is bigger than the
 * other one */
IntAdjoinSqrt2.prototype.compare = function (other) {
    if (this.eq(other)) {
        return 0;
    } else {
        var floatThis = this.toFloat();
        var floatOther = other.toFloat();
        if (floatThis < floatOther) {
            return -1;
        } else {
            return 1;
        }
    }
    /* Other possible method without conversion to float
     * if (this.eq(other)){
     *    return 0;
     * } else if ((this.coeffInt > other.coeffInt && this.coeffSqrt >= other.coeffSqrt)
     *   || (this.coeffInt >= other.coeffInt && this.coeffSqrt > other.coeffSqrt)){
     *   return 1;
     * }  else if ((this.coeffInt < other.coeffInt && this.coeffSqrt <= other.coeffSqrt) ||
     *    this.coeffInt <= other.coeffInt && this.coeffSqrt < other.coeffSqrt){
     *    return -1;
     * } else{
     *  // a + bx < c + dx -> a-c < (d-b)x
     *  var bothPositive = (this.coeffInt - other.coeffInt > 0 && other.coeffSqrt - this.coeffSqrt > 0);
     *  var bothNegative = (this.coeffInt - other.coeffInt < 0 && other.coeffSqrt - this.coeffSqrt < 0);
     *  var left = this.coeffInt*this.coeffInt + other.coeffInt*other.coeffInt;
     *  left -= this.coeffInt * other.coeffInt * 2;
     *   var right = other.coeffSqrt*other.coeffSqrt + this.coeffSqrt*this.coeffSqrt;
     *    right -= other.coeffSqrt * this.coeffSqrt * 2;
     *   right *= 2;
     *   if (bothPositive && left > right){
     *       return 1;
     *   } else if (bothPositive && left < right){
     *       return -1;
     *   } else if (bothNegative && left < right){
     *       return 1;
     *   } else if (bothNegative && left > right) {
     *       return -1;
     *   } else {
     *       ??
     *   }
     * }  */
};

/* Compare function to be passed to sorting functions */
var compareIntAdjoinSqrt2s = function (numberA, numberB) {
    return numberA.compare(numberB);
};

/* Compute the absolute distance between this and another number */
IntAdjoinSqrt2.prototype.distance = function (other){
    var result = this.dup();
    result.subtract(other);
    return result.abs();
};

/* Check if two numbers lie withing a given range of oneanother */
IntAdjoinSqrt2.prototype.closeNumbers = function (other, range) {
    return numberRange(this.toFloat(), other.toFloat(), range);
};

/* Check if this number is equal to zero, use === during generating */
IntAdjoinSqrt2.prototype.isZero = function () {
    if (generating) {
        return this.coeffInt === 0 && this.coeffSqrt === 0;
    } else {
        return (numberEq(this.coeffInt, 0) && numberEq(this.coeffSqrt, 0));
    }
};

/* Basic arithmetic - Adding another number to this one */
IntAdjoinSqrt2.prototype.add = function (other) {
    this.coeffInt += other.coeffInt;
    this.coeffSqrt += other.coeffSqrt;
    return this;
};

/* Basic arithmetic - Subtracting another number from this one */
IntAdjoinSqrt2.prototype.subtract = function (other) {
    this.coeffInt -= other.coeffInt;
    this.coeffSqrt -= other.coeffSqrt;
    return this;
};

/* Basic arithmetic - Multiplying this number by another one */
IntAdjoinSqrt2.prototype.multiply = function (other) {
    /* (a + bx)*(c + dx) = (ac + bdxx) + (ad + bc)*x where x = sqrt(2) */
    var coeffIntCopy = this.coeffInt;
    this.coeffInt = coeffIntCopy * other.coeffInt + 2 * this.coeffSqrt * other.coeffSqrt;
    this.coeffSqrt = coeffIntCopy * other.coeffSqrt + this.coeffSqrt * other.coeffInt;
    return this;
};

/* Basic arithmetic - Dividing this number another one --> will possibly result
 * in floating point coefficients */
IntAdjoinSqrt2.prototype.div = function (other) {
    var denominator = other.coeffInt * other.coeffInt - 2 * other.coeffSqrt * other.coeffSqrt;
    if (numberEq(denominator, 0)) {
        //console.log("Division by 0 is not possible!");
        return;
    }
    /* (a + bx)/(c + dx) = ((a + bx)*(c - dx))/((c + dx)*(c - dx)) with x = sqrt(2)
     * = (ac- 2bd)/(cc - ddxx) + (bc- ad)*x/(cc - ddxx) */
    var coeffIntCopy = this.coeffInt;
    this.coeffInt = coeffIntCopy * other.coeffInt - 2 * this.coeffSqrt * other.coeffSqrt;
    this.coeffSqrt = this.coeffSqrt * other.coeffInt - coeffIntCopy * other.coeffSqrt;
    return this;
};

/* Basic arithmetic - Negation */
IntAdjoinSqrt2.prototype.neg = function () {
    this.coeffInt = -this.coeffInt;
    this.coeffSqrt = -this.coeffSqrt;
    return this;
};

/* Basic arithmetic - Absolute Value */
IntAdjoinSqrt2.prototype.abs = function () {
    if (this.toFloat() < 0){
        this.coeffInt = -this.coeffInt;
        this.coeffSqrt = -this.coeffSqrt;
    }
    return this;
};

/* Basic arithmetic - Scaling of the coefficients */
IntAdjoinSqrt2.prototype.scale = function (factor) {
    if (numberEq(factor, 0)) {
        console.log("Scaling by 0 is not possible!");
        /* Somehow this fixes strange Safari error ?? */
        console.log(JSON.stringify(this));
        return;
    }
    this.coeffInt *= factor;
    this.coeffSqrt *= factor;
    return this;
};

/* Min and max operations for this special number type */
var IntAdjoinSqrt2Min = function (a, b) {
    var compare = a.compare(b);
    if (compare <= 0) {
        return a;
    } else {
        return b;
    }
};

var IntAdjoinSqrt2Max = function (a, b) {
    var compare = a.compare(b);
    if (compare >= 0) {
        return a;
    } else {
        return b;
    }
};

// === point.js ===
/**
 * Class for a projective three-dimensional point or vector
 */

/* Constructor */
function Point(x, y) {
    if (typeof x === 'undefined') {
        this.x = new IntAdjoinSqrt2(0, 0);
    } else {
        this.x = x;
    }
    if (typeof y === 'undefined') {
        this.y = new IntAdjoinSqrt2(0, 0);
    } else {
        this.y = y;
    }
}

/* Duplication */
Point.prototype.dup = function () {
    return new Point(this.x.dup(), this.y.dup());
};

/* Conversion and to floating point numbers of x- and y-coordinates */
Point.prototype.toFloatX = function () {
    return this.x.toFloat();
};

Point.prototype.toFloatY = function () {
    return this.y.toFloat();
};


/* Comparison of Points by first x- and then y-coordinate, returns -1 if
 * this point is "smaller" than the other one and 1, if this one is "bigger" than
 * the other one*/
Point.prototype.compare = function (other) {
    var xCompare = this.x.compare(other.x);
    var yCompare = this.y.compare(other.y);
    if (xCompare != 0) {
        return xCompare;
    } else {
        return yCompare;
    }
};

/* Comparison of Points by first y- and then x-coordinate, returns -1 if
 * this point is "smaller" than the other one and 1, if this one is "bigger" than
 * the other one*/
Point.prototype.compareYX = function (other) {
    var xCompare = this.x.compare(other.x);
    var yCompare = this.y.compare(other.y);
    if (yCompare != 0) {
        return yCompare;
    } else {
        return xCompare;
    }
};

/* Returns true if the given direction vector is the same or a multiple this one */
Point.prototype.multipleOf = function (other) {
    /* Direction vectors are a multiple of each other if they either are both
     * equal to (0,0), if they both have the form (0,a) or (a,0) where the a has
     * has the same sign in both cases or (a,b) = s*(c,d) */
    var sameSignX = this.x.sameSign(other.x);
    var sameSignY = this.y.sameSign(other.y);
    if (!(sameSignX && sameSignY)) return false;
    if (this.x.isZero() && other.x.isZero()) {
        if (this.y.isZero() && other.y.isZero()) {
            return true;
        } else {
            return sameSignY;
        }
    } else if (this.y.isZero() && other.y.isZero()) {
        return sameSignX;
    } else {
        var xFactor = this.x.dup().div(other.x);
        var yFactor = this.y.dup().div(other.y);
        if (typeof xFactor === 'undefined' || typeof yFactor === 'undefined') {
            console.log("Undefined");
            console.log(this.x.coeffInt + "," + this.x.coeffSqrt + " - "  + this.y.coeffInt + "," + this.y.coeffSqrt);
            console.log(other.x.coeffInt + "," + other.x.coeffSqrt + " - "  + other.y.coeffInt + "," + other.y.coeffSqrt);
            return false;
        } else {
            /*var res = xFactor.eq(yFactor);
            if (res) {
                console.log("True");
                console.log(this.x.coeffInt + "," + this.x.coeffSqrt + " - "  + this.y.coeffInt + "," + this.y.coeffSqrt);
                console.log(other.x.coeffInt + "," + other.x.coeffSqrt + " - "  + other.y.coeffInt + "," + other.y.coeffSqrt);
            }*/
            return xFactor.eq(yFactor);
        }
    }
};

/* Function for comparing points used in sorting */
var comparePoints = function (pointA, pointB) {
    return pointA.compare(pointB);
};

var comparePointsYX = function (pointA, pointB) {
    return pointA.compareYX(pointB);
};

/* Points are equal if both coordinates are equal */
Point.prototype.eq = function (other) {
    return this.x.eq(other.x) && this.y.eq(other.y);
};

/* check if both coordinates lie within a given range of each other */
var closePoint = function (pointA, pointB, range) {
    return pointA.x.closeNumbers(pointB.x, range) && pointA.y.closeNumbers(pointB.y, range);
};

/* Check if this point is equal to (0,0) */
Point.prototype.isZero = function () {
    return this.x.isZero() && this.y.isZero();
};

/* Returns the length of the vector from (0,0) to this point as a number */
Point.prototype.length = function () {
    return Math.sqrt(this.dotProduct(this).toFloat());
};

Point.prototype.neg = function () {
    this.x.neg();
    this.y.neg();
    return this;
};

/* Compute angle of this point interpreted as a direction vector */
Point.prototype.angle = function () {
    if (this.isZero()) {
        return 0;
    }
    var angle = Math.atan2(this.toFloatY(), this.toFloatX());
    angle = clipAngle(toDegrees(angle));
    /* (Angles should be multiples of 45 degrees, so this shouldn't cause problems */
    return Math.round(angle);
};

Point.prototype.distance = function (other) {
    var toOther = other.dup().subtract(this);
    return toOther.length();
};

Point.prototype.angleTo = function (other) {
    /* The angle is calculated with atan2, which is not defined for (0,0).
     * Therefore, handle cases where one point is (0,0) first */
    if (this.isZero()) {
        return other.angle();
    }
    if (other.isZero()) {
        return this.angle();
    }
    var angle = 360 - (other.angle() - this.angle());
    angle = clipAngle(angle);
    return angle;
};

/* Combinations of Points */
Point.prototype.add = function (other) {
    this.x.add(other.x);
    this.y.add(other.y);
    return this;
};

Point.prototype.middle = function (other) {
    var result = new Point();
    result.add(this);
    result.add(other);
    result.scale(0.5);
    return result;
};

Point.prototype.subtract = function (other) {
    this.x.subtract(other.x);
    this.y.subtract(other.y);
    return this;
};

Point.prototype.normalize = function () {
    var length = this.length();
    if (numberNEq(length, 0)) {
        this.x.scale(1 / length);
        this.y.scale(1 / length);
    }
    return this;
};

Point.prototype.dotProduct = function (other) {
    /* Multiplication of respective coordinates then summation of those products */
    return this.x.dup().multiply(other.x).add(this.y.dup().multiply(other.y));
};

Point.prototype.determinant = function (other) {
    /* In 2D, the cross product corresponds to the determinant of the matrix with the
     * two points as rows or columns */
    return this.x.dup().multiply(other.y).subtract(this.y.dup().multiply(other.x));
};

/* Transform a point by a given 3x3-matrix, this includes a transformation into
 * projective space and back  */
Point.prototype.transform = function (transMatrix) {
    if (transMatrix.length != 3) {
        console.log("Matrix seems to have the wrong dimension!");
        return;
    }
    var z = new IntAdjoinSqrt2(1, 0);
    var copy = this.dup();
    this.x = copy.x.dup().multiply(transMatrix[0][0]);
    this.x.add(copy.y.dup().multiply(transMatrix[0][1]));
    this.x.add(z.dup().multiply(transMatrix[0][2]));
    this.y = copy.x.dup().multiply(transMatrix[1][0]);
    this.y.add(copy.y.dup().multiply(transMatrix[1][1]));
    this.y.add(z.dup().multiply(transMatrix[1][2]));
    var zCopy = z.dup();
    z = copy.x.dup().multiply(transMatrix[2][0]);
    z.add(copy.y.dup().multiply(transMatrix[2][1]));
    z.add(zCopy.dup().multiply(transMatrix[2][2]));
    if (numberNEq(z, 1) && numberNEq(z, 0)) {
        this.x.div(z);
        this.y.div(z);
    }
    return this;
};

Point.prototype.translate = function (transX, transY) {
    var translationMatrix =
        [[new IntAdjoinSqrt2(1, 0), new IntAdjoinSqrt2(0, 0), transX],
            [new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(1, 0), transY],
            [new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(1, 0)]];
    return this.transform(translationMatrix);
};

Point.prototype.rotate = function (angle) {
    /* Transform angle to that it falls in the interval [0;360] */
    angle = clipAngle(angle);
    var cos;
    var sin;
    /* Handle cases where the angle is a multiple of 45 degrees first */
    /* If angle is not a multiple of 45 degrees */
    if (angle % 45 != 0) {
        cos = new IntAdjoinSqrt2(Math.cos(toRadians(angle)), 0);
        sin = new IntAdjoinSqrt2(Math.sin(toRadians(angle)), 0);
    } else {
        /* Determine value of sin and cos */
        if (angle % 90 != 0) {
            cos = new IntAdjoinSqrt2(0, 0.5);
            sin = new IntAdjoinSqrt2(0, 0.5);
        } else if (angle % 180 != 0) {
            cos = new IntAdjoinSqrt2(0, 0);
            sin = new IntAdjoinSqrt2(1, 0);
        } else {
            cos = new IntAdjoinSqrt2(1, 0);
            sin = new IntAdjoinSqrt2(0, 0);
        }
        /* Determine the sign of sin and cos */
        if (angle > 180 && angle < 360) {
            sin.neg();
        }
        if (angle > 90 && angle < 270) {
            cos.neg();
        }
    }
    var rotationMatrix = [[cos, sin.dup().neg(), new IntAdjoinSqrt2(0, 0)],
        [sin, cos, new IntAdjoinSqrt2(0, 0)],
        [new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(1, 0)]];
    this.transform(rotationMatrix);
    return this;
};

Point.prototype.scale = function (factor) {
    if (numberEq(0, factor)) {
        console.log("Attempt to scale by 0!");
        /* Somehow this fixes strange Safari error ?? */
        console.log(JSON.stringify(this));
        return;
    }
    this.x.scale(factor);
    this.y.scale(factor);
    return this;
};

/* Returns the relative orientation of three points, if the points are collinear,
 * the method returns 0, otherwise it return -1 or +1 depending on which side */
var relativeOrientation = function (pointA, pointB, pointC) {
    var determinant = pointA.dup().subtract(pointC).determinant(pointB.dup().subtract(pointC));
    if (determinant.isZero()) {
        return 0;
    } else {
        return determinant.toFloat() > 0 ? 1 : -1;
    }
};

/* Checks if an array contains two points more than once */
var bothPointsMultipleTimes = function (pointArray, pointA, pointB) {
    var occurrenceA = [];
    var occurrenceB = [];
    for (var pointId = 0; pointId < pointArray.length; pointId++) {
        if (pointArray[pointId].eq(pointA)) {
            occurrenceA.push(pointId);
        }
        if (pointArray[pointId].eq(pointB)) {
            occurrenceB.push(pointId);
        }
    }
    return occurrenceA.length >= 2 && occurrenceB.length >= 2;
};

// === lineSegement.js ===
/**
 * Class for a line segment connecting two points
 */

/* Constructor */
function LineSegment(point1, point2) {
    if (point1 === 'undefined') {
        this.point1 = new Point();
    } else {
        this.point1 = point1;
    }
    if (point2 === 'undefined') {
        this.point2 = new Point();
    } else {
        this.point2 = point2;
    }
    /* Order the points so that the point with lower x and lower y values is
     * saved in point1 */
    if (!this.point1.isZero() && !this.point2.isZero() || this.point2.isZero() && !this.point1.isZero()) {
        var compare = this.point1.compare(this.point2);
        if (compare === 1) {
            var point1Copy = this.point1;
            this.point1 = this.point2;
            this.point2 = point1Copy;
        }
    }
}

/* Duplication */
LineSegment.prototype.dup = function () {
    return new LineSegment(this.point1.dup(), this.point2.dup());
};

/* Properties of the segment */

LineSegment.prototype.length = function () {
    return this.point1.distance(this.point2);
};

LineSegment.prototype.direction = function () {
    return this.point2.dup().subtract(this.point1);
};

LineSegment.prototype.lineParameters = function () {
    /* For each point on a line segment the following equation holds: point_1 +
     * t*(point_2 - point_1). The points on the segment have t between 0 and 1,
     * for t outside that interval, the point lies only on the line formed by the
     * connection of the two points, not on the segment itself. By using one
     * equation for both x- and y-coordinates, solving for t and than setting the
     * two equations equal, the calculation below for the line parameters can be
     * derived. Cases where the line is parallel to either the x- or y-axis have
     * to be treated specially (as they would to lead to e.g. division by 0) */
    var parameters = [];
    if (this.point1.x.eq(this.point2.x)) {
        parameters[0] = 1.0;
        parameters[1] = 0.0;
        parameters[2] = this.point1.x.dup().neg().toFloat();
    } else if (this.point1.y.eq(this.point2.y)) {
        parameters[0] = 0.0;
        parameters[1] = 1.0;
        parameters[2] = this.point1.y.dup().neg().toFloat();
    } else {
        /* Comes from line equations using points -> solve for t, set equal */
        var direction = this.direction();
        parameters[0] = direction.toFloatX() / direction.toFloatY();
        parameters[1] = -1.0;
        parameters[2] = this.point2.determinant(this.point1).toFloat()
        / direction.toFloatX();
    }
    return parameters;
};

/* Comparison - equality of two line segments */
LineSegment.prototype.eq = function (other) {
    return (this.point1.eq(other.point1) && this.point2.eq(other.point2)) ||
        (this.point2.eq(other.point1) && this.point1.eq(other.point2));
};

/* Comparison for sorting such that the segment with a point with the lowest x-
 * and y-coordinate comes before (return of -1 is this should be before other, 0
 * for equal segments and +1 if this
 */
LineSegment.prototype.compare = function (other) {
    var point1Compare = this.point1.compare(other.point1);
    var point2Compare = this.point2.compare(other.point2);
    if (point1Compare === 'undefined' || point2Compare === 'undefined') {
        console.log("Comparison between the segments is not possible!");
        return;
    }
    if (point1Compare != 0) {
        return point1Compare;
    } else {
        return point2Compare;
    }
};

var compareLineSegments = function (segmentA, segmentB) {
    return segmentA.compare(segmentB);
};

/* Returns an array of LineSegments, created from this lineSegment when it is split
 * at the given splitPoints (given as an array)
 */
LineSegment.prototype.split = function (splitPoints) {
    /* If no points are given, return this segment in an array*/
    if (splitPoints.length === 0) {
        return [this];
    }
    /* Sort points along segment */
    splitPoints = splitPoints.sort(comparePoints);
    /* Create new segments - staring from the first point of this segment, all
     * following segments go from the last process point to the next split point */
    var segments = [];
    segments[0] = new LineSegment(this.point1, splitPoints[0]);
    var i;
    for (i = 1; i < splitPoints.length; i++) {
        segments[i] = new LineSegment(splitPoints[i - 1], splitPoints[i]);
    }
    segments[i] = new LineSegment(splitPoints[i - 1], this.point2);
    return segments;
};

/* Calculates the parameter for the projection of the given point onto the line
 * formed by the two points in this line segment (projected_point = point_1 +
 * t*(point_2 - point_1), t is calculated) */
LineSegment.prototype.projectedParameter = function (point) {
    if (this.point1.eq(this.point2)) {
        return 1;
    }
    /* Projection of point onto line is the same as projection of the vector start
     * to point onto the direction vector. This projection vector p is parallel
     * to the direction vector (thus just a scaled version of it) => p = s *
     * normalized_direction. s is equal to the length of the vector to project
     * times the cos of the angle the two vectors enclose. This again is equal
     * to the dot product of the vector to project and the normalized other vector,
     * leading to the calculation below */
    var startToPoint = point.dup().subtract(this.point1);
    var direction = this.direction();
    var parameter = startToPoint.dotProduct(direction).toFloat()
        / (direction.dotProduct(direction)).toFloat();
    return parameter;
};

/* Returns true if the given point is on the segment, but is not equal to either
 * of the endpoints */
LineSegment.prototype.onSegment = function (point) {
    if (point.eq(this.point1) || point.eq(this.point2) || this.point1.eq(this.point2)) {
        return false;
    }
    /* Calculate twice the area of the triangle of the two segment points and the
     * given point, if the area is 0, the three points are collinear */
    if (relativeOrientation(this.point1, this.point2, point) === 0) {
        var parameter = this.projectedParameter(point);
        /* Check if parameter is so that the point lies within the two segment points */
        if (parameter >= 0 && parameter <= 1) {
            return true;
        } else {
            return false;
        }
    }
    return false;
};

/* Returns true if the given point is on the segment, but is not equal to either
 * of the endpoints */
LineSegment.prototype.onSegmentIncludingEndpoints = function (point) {
    if (point.eq(this.point1) || point.eq(this.point2) || this.point1.eq(this.point2)) {
        return true;
    }
    /* Calculate twice the area of the triangle of the two segment points and the
     * given point, if the area is 0, the three points are collinear */
    if (relativeOrientation(this.point1, this.point2, point) === 0) {
        var parameter = this.projectedParameter(point);
        /* Check if parameter is so that the point lies within the two segment points */
        if (parameter >= 0 && parameter <= 1) {
            return true;
        } else {
            return false;
        }
    }
    return false;
};

LineSegment.prototype.intersectsOrientations = function (other) {
    /* Find the four relative orientations for all combinations of one line segments
     * and one point from the respective other line segment */
    var orient1 = relativeOrientation(this.point1, this.point2, other.point1);
    var orient2 = relativeOrientation(this.point1, this.point2, other.point2);
    var orient3 = relativeOrientation(other.point1, other.point2, this.point1);
    var orient4 = relativeOrientation(other.point1, other.point2, this.point2);
    /* The lines intersect if the points from one line segments do not lie on the
     * same side of the other line segment (and the other way around) */
    if (orient1 != orient2 && orient3 != orient4) {
        return true;
    } else {
        return false;
    }
};

/* Returns true if the this segment and the other segment intersect in exactly one
 * point but none of the endpoints are equal */
LineSegment.prototype.intersectsIncludingSegment = function (other) {
    if (this.point1.eq(other.point1) || this.point2.eq(other.point1)
        || this.point1.eq(other.point2) || this.point2.eq(other.point2)) {
        return false;
    }
    return this.intersectsOrientations(other);
};

/* Returns true if the this segment and the other segment intersect in exactly one
 * point which is not equal to either of the endpoints of either segment */
LineSegment.prototype.intersects = function (other) {
    /* First check if any of the endpoints are contained in the respective other
     * segment */
    if (this.onSegmentIncludingEndpoints(other.point1) || this.onSegmentIncludingEndpoints(other.point2) ||
        other.onSegmentIncludingEndpoints(this.point1) || other.onSegmentIncludingEndpoints(this.point2)) {
        return false;
    }
    return this.intersectsOrientations(other);
};

/* Returns the angle between two lineSegments if they have an endpoint in common */
LineSegment.prototype.angleTo = function (other) {
    /* Find common endpoint and calculate direction vectors from the common point
     * to two other points */
    var thisDirection;
    var otherDirection;
    if (this.point1.eq(other.point1)) {
        thisDirection = this.direction();
        otherDirection = other.direction();
    } else if (this.point1.eq(other.point2)) {
        thisDirection = this.direction();
        otherDirection = other.direction().scale(-1);
    } else if (this.point2.eq(other.point1)) {
        thisDirection = this.direction().scale(-1);
        otherDirection = other.direction();
    } else if (this.point2.eq(other.point2)) {
        thisDirection = this.direction().scale(-1);
        otherDirection = other.direction().scale(-1);
    } else {
        /* No common point */
        return;
    }
    /* Angle between those is Angle between the segments */
    return thisDirection.angleTo(otherDirection);
};

// === directions.js ===
/**
 * Definition of directions for each of the tans, the anchor point for each piece
 * is at position x, the directions are defined in clockwise order (except for
 * the flipped parallelogram) and are the vectors to the points a,b,(c), where c
 * is only for four-sided tans, the pieces are all constructed from 16 basic
 * triangles, so that the square built from all 7 pieces has a side length of 24
 * x---a  x----a  x-----a        c-----b
 * |  /   |    |   \     \      /     /
 * | /    |    |    \     \    /     /
 * b      c----b     c-----b  x-----a
 */
var Directions = [];
var InsideDirections = [];
var SegmentDirections = [];
var numOrientations = 8;

/* Create Array for each tan piece */
for (var index = 0; index <= 5; index++) {
    InsideDirections[index] = [];
    Directions[index] = [];
    SegmentDirections[index] = [];
}

/* Fill the first entry of each array with the direction vectors for when
 * a piece is not rotated */
Directions[0][0] =
    [new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 0)),
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 12))];
Directions[1][0] =
    [new Point(new IntAdjoinSqrt2(12, 0), new IntAdjoinSqrt2(0, 0)),
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(12, 0))];
Directions[2][0] =
    [new Point(new IntAdjoinSqrt2(0, 6), new IntAdjoinSqrt2(0, 0)),
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 6))];
Directions[3][0] =
    [new Point(new IntAdjoinSqrt2(0, 6), new IntAdjoinSqrt2(0, 0)),
        new Point(new IntAdjoinSqrt2(0, 6), new IntAdjoinSqrt2(0, 6)),
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 6))];
Directions[4][0] =
    [new Point(new IntAdjoinSqrt2(12, 0), new IntAdjoinSqrt2(0, 0)),
        new Point(new IntAdjoinSqrt2(18, 0), new IntAdjoinSqrt2(6, 0)),
        new Point(new IntAdjoinSqrt2(6, 0), new IntAdjoinSqrt2(6, 0))];
Directions[5][0] =
    [new Point(new IntAdjoinSqrt2(12, 0), new IntAdjoinSqrt2(0, 0)),
        new Point(new IntAdjoinSqrt2(18, 0), new IntAdjoinSqrt2(-6, 0)),
        new Point(new IntAdjoinSqrt2(6, 0), new IntAdjoinSqrt2(-6, 0))];

/* Calculate some direction vectors to points that lie inside each tan, for fast
 * overlap rejection, this includes the center of each tan, for four-sided tans
 * the center of three out of four vertices and for medium and large triangles
 * the center in each half of the triangle */
for (var tanTypeId = 0; tanTypeId <= 5; tanTypeId++) {
    var centerPoint = new Point();
    for (var pointId = 0; pointId < Directions[tanTypeId][0].length; pointId++) {
        centerPoint.add(Directions[tanTypeId][0][pointId]);
    }
    centerPoint.scale(1 / (Directions[tanTypeId][0].length + 1));
    InsideDirections[tanTypeId][0] = [];
    InsideDirections[tanTypeId][0][0] = centerPoint;
}
for (tanTypeId = 0; tanTypeId <= 1; tanTypeId++) {
    var middle1 = Directions[tanTypeId][0][0].dup().add(Directions[tanTypeId][0][1]).scale(0.5);
    var insidePoint1 = Directions[tanTypeId][0][0].dup().add(middle1);
    var insidePoint2 = Directions[tanTypeId][0][1].dup().add(middle1);
    insidePoint1.scale(1 / (Directions[tanTypeId][0].length));
    InsideDirections[tanTypeId][0][1] = insidePoint1;
    insidePoint2.scale(1 / (Directions[tanTypeId][0].length));
    InsideDirections[tanTypeId][0][2] = insidePoint2;
    /* Add center of a triangle formed by the anchor and the middle of the two
     * adjacent segments for the large triangle tan */
    if (tanTypeId === 0) {
        var middle2 = Directions[tanTypeId][0][0].dup().scale(0.5);
        var middle3 = Directions[tanTypeId][0][1].dup().scale(0.5);
        var insidePoint3 = middle2.add(middle3);
        insidePoint3.scale(1 / (Directions[tanTypeId][0].length));
        insidePoint3.scale(1 / (Directions[tanTypeId][0].length));
    }
}
for (tanTypeId = 3; tanTypeId <= 5; tanTypeId++) {
    insidePoint1 = new Point();
    insidePoint2 = new Point();
    for (pointId = 0; pointId < Directions[tanTypeId][0].length; pointId++) {
        if (pointId != Directions[tanTypeId][0].length - 1) {
            insidePoint1.add(Directions[tanTypeId][0][pointId]);
        }
        insidePoint2.add(Directions[tanTypeId][0][pointId])
    }
    insidePoint1.scale(1 / (Directions[tanTypeId][0].length));
    InsideDirections[tanTypeId][0][1] = insidePoint1;
    insidePoint2.scale(1 / (Directions[tanTypeId][0].length));
    InsideDirections[tanTypeId][0][2] = insidePoint2;
}
/* Matrix for rotating by 45 degrees */
var rotationMatrix =
    [[new IntAdjoinSqrt2(0, 0.5), new IntAdjoinSqrt2(0, -0.5), new IntAdjoinSqrt2(0, 0)],
        [new IntAdjoinSqrt2(0, 0.5), new IntAdjoinSqrt2(0, 0.5), new IntAdjoinSqrt2(0, 0)],
        [new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(1, 0)]];
/* For each type, rotate the direction vectors of orientation orientId by 45
 * degrees to get the direction vectors for orientation orientId+1 */
for (tanTypeId = 0; tanTypeId <= 5; tanTypeId++) {
    for (var orientId = 0; orientId < 7; orientId++) {
        Directions[tanTypeId][orientId + 1] = [];
        InsideDirections[tanTypeId][orientId + 1] = [];
        for (var pointId = 0; pointId < InsideDirections[tanTypeId][orientId].length; pointId++) {
            InsideDirections[tanTypeId][orientId + 1][pointId] = InsideDirections[tanTypeId][orientId][pointId].dup().transform(rotationMatrix);
        }
        for (var dir = 0; dir < Directions[tanTypeId][0].length; dir++) {
            Directions[tanTypeId][orientId + 1][dir] =
                Directions[tanTypeId][orientId][dir].dup().transform(rotationMatrix);
        }
    }
}

/* Pre-calculate the directions of the segments from each point to avoid
 * calculating them over and over again */
for (tanTypeId = 0; tanTypeId <= 5; tanTypeId++) {
    for (orientId = 0; orientId <= 7; orientId++) {
        SegmentDirections[tanTypeId][orientId] = [];
        /* Anchor point, take first and last direction */
        SegmentDirections[tanTypeId][orientId][0] =
            [Directions[tanTypeId][orientId][0].dup(), Directions[tanTypeId]
                [orientId][(tanTypeId < 3) ? 1 : 2].dup()];
        /* First point, take negated direction to the point from the anchor, for
         * the second segment, add Direction to the second point to the direction
         * for the first segment */
        SegmentDirections[tanTypeId][orientId][1] =
            [Directions[tanTypeId][orientId][0].dup().neg(),
                Directions[tanTypeId][orientId][0].dup().neg().add(Directions
                    [tanTypeId][orientId][1].dup())];
        /* Second point, calculation depends on tan type, for three-sided tans
         * handle the same way as first point, for four-sided tans first calculate
         * direction to the anchor, then add respective direction vectors */
        if (tanTypeId < 3) {
            SegmentDirections[tanTypeId][orientId][2] =
                [Directions[tanTypeId][orientId][1].dup().neg(),
                    Directions[tanTypeId][orientId][1].dup().neg().add(Directions
                        [tanTypeId][orientId][0].dup())];
        } else {
            var toAnchor = Directions[tanTypeId][orientId][1].dup().neg();
            SegmentDirections[tanTypeId][orientId][2] =
                [Directions[tanTypeId][orientId][0].dup().add(toAnchor),
                    Directions[tanTypeId][orientId][2].dup().add(toAnchor)];
            /* Third point, handled the same way as second point for three-sided */
            SegmentDirections[tanTypeId][orientId][3] =
                [Directions[tanTypeId][orientId][2].dup().neg(),
                    Directions[tanTypeId][orientId][2].dup().neg().add(Directions
                        [tanTypeId][orientId][1].dup())];
        }
    }
}

/* Translation vectors that have to be applied to the anchor when flipping the
 * parallelogram, the first half of the array are the vectors when switching
 * between tan type 5 and 4, the second half are for the switch back */
var FlipDirections = [[new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(-6, 0)), /* 0 */
    new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 6)), /* 1 */
    new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(18, 0)), /* 2 */
    new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 12)), /* 3 */
    new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(6, 0)), /* 4 */
    new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, -6)), /* 5 */
    new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(-18, 0)), /* 6 */
    new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, -12))], /* 7 */
    [new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(6, 0)), /* 0 */
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 12)), /* 1 */
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(18, 0)), /* 2 */
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 6)), /* 3 */
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(-6, 0)), /* 4 */
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, -12)), /* 5 */
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(-18, 0)), /* 6 */
        new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, -6))]];
/* 7 */

// === tan.js ===
/** Class for a Tan */
var areaSum = new IntAdjoinSqrt2(576, 0);

/* Constructor: tanType is a number from 0 to 5, depending on which tan the object
 * describes where 0: big triangle, 1: medium triangle, 2: small triangle,
 * 3: square, 4: parallelogram and 5: flipped parallelogram, anchor is one specific
 * point, orientation is a number between
 * 0 (0 degrees) and 7 (315 degrees) */
function Tan(tanType, anchor, orientation) {
    this.tanType = tanType;
    this.anchor = anchor;
    this.orientation = orientation;
    if (!(typeof generating === 'undefined') && generating) {
        this.points = this.getPoints();
        this.segments = this.getSegments();
        this.insidePoints = this.getInsidePoints();
    }
}

Tan.prototype.dup = function () {
    return new Tan(this.tanType, this.anchor.dup(), this.orientation);
};

Tan.prototype.area = function () {
    var areas = [96, 48, 24, 48, 48, 48];
    return areas[this.tanType];
};

/* Calculate the points involved in this tan, using anchor point and pre-
 * calculated direction vectors */
Tan.prototype.getPoints = function () {
    if (generating && typeof this.points != 'undefined') {
        return this.points;
    }
    var points = [];
    points[0] = this.anchor.dup();
    var directions = Directions[this.tanType][this.orientation];
    for (var dirId = 0; dirId < directions.length; dirId++) {
        var current = this.anchor.dup();
        current.add(directions[dirId]);
        points[dirId + 1] = current;
    }
    return points;
};

/* Calculate segments from points (connect consecutive points to segments */
Tan.prototype.getSegments = function () {
    if (generating && typeof this.segments != 'undefined') {
        return this.segments;
    }
    var segments = [];
    var points = this.getPoints();
    for (var pointId = 0; pointId < points.length - 1; pointId++) {
        segments[pointId] = new LineSegment(points[pointId], points[(pointId + 1)]);
    }
    segments[pointId] = new LineSegment(points[pointId], points[0]);
    return segments;
};

Tan.prototype.center = function () {
    return this.anchor.dup().add(InsideDirections[this.tanType][this.orientation][0]);
};

/* Calculate points inside this tan from anchor and pre-calculated directions */
Tan.prototype.getInsidePoints = function () {
    if (generating && typeof this.insidePoints != 'undefined') {
        return this.insidePoints;
    }
    var insidePoints = [];
    var numInsidePoints = InsideDirections[this.tanType][this.orientation].length;
    for (var pointId = 0; pointId < numInsidePoints; pointId++) {
        insidePoints.push(this.anchor.dup().add(InsideDirections[this.tanType][this.orientation][pointId]));
    }
    return insidePoints;
};

Tan.prototype.toSVG = function () {
    var points = this.getPoints();
    var pointsString = "";
    for (var i = 0; i < points.length; i++) {
        pointsString += points[i].toFloatX() + ", " + points[i].toFloatY() + " ";
    }
    return pointsString;
};

/* Functions based on multiple tans */

var getAllPoints = function (tans) {
    var points = [];
    /* Add points of each tan */
    for (var i = 0; i < tans.length; i++) {
        var currentPoints = tans[i].getPoints();
        points = points.concat(currentPoints);
    }
    /* Eliminate duplicates */
    points = eliminateDuplicates(points, comparePoints, true);
    return points;
};

var outlineArea = function (outline) {
    var area = new IntAdjoinSqrt2(0, 0);
    for (var pointId = 0; pointId < outline.length - 1; pointId++) {
        /* Calculate the cross product of consecutive points. This corresponds
         * to twice the area of the triangle (0,0) - vertices[p] -
         * vertices[(p+1)%num_vertices]. This area is positive if the vertices
         * of that triangle are arranged in a counterclockwise order and negative
         * if the vertices are arranged in a clockwise order
         */
        area.add(outline[pointId].determinant(outline[(pointId + 1)]));
    }
    area.add(outline[pointId].determinant(outline[0]));
    area.abs();
    return area.scale(0.5);
};

var tanSumArea = function (tans) {
    var area = 0;
    for (var tanId = 0; tanId < tans.length; tanId++) {
        area += tans[tanId].area();
    }
    return area;
};

/* Check if a given outline contains all the given points */
var outlineContainsAll = function (outline, allPoints) {
    for (var pointId = 0; pointId < allPoints.length; pointId++) {
        var contains = containsPoint(outline, allPoints[pointId]);
        if (contains === -1) {
            return false;
        }
    }
    return true;
};

var computeSegments = function (allPoints, tans) {
    /* First calculate all line segments involved in the tangram. These line
     * segments are the segments of each individual tan however split up at points
     * from other tans */
    var allSegments = [];
    var currentSegments;
    for (var tanId = 0; tanId < tans.length; tanId++) {
        /* For the line segment of each tan, check if there exists points from
         * other tans on the segment, if that is the case, split the segment at
         * these points */
        currentSegments = tans[tanId].getSegments();
        for (var segmentId = 0; segmentId < currentSegments.length; segmentId++) {
            var splitPoints = [];
            for (var pointId = 0; pointId < allPoints.length; pointId++) {
                if (currentSegments[segmentId].onSegment(allPoints[pointId])) {
                    splitPoints.push(allPoints[pointId]);
                }
            }
            allSegments = allSegments.concat(currentSegments[segmentId].split(splitPoints));
        }
    }
    /* Throw out all line segments that occur twice (they will not be part of
     * the outline anyways */
    allSegments = eliminateDuplicates(allSegments, compareLineSegments, false);
    return allSegments;
};

/* Find segment with minimum angle to a given lastSegment */
var findMinSegments = function (lastSegment, segments) {
    var minAngle = 360;
    var minIndex = -1;
    for (var segmentId = 0; segmentId < segments.length; segmentId++) {
        var currentAngle = segments[segmentId].angleTo(lastSegment);
        if (currentAngle < minAngle) {
            minIndex = segmentId;
            minAngle = currentAngle;
        }
    }
    return [minIndex, minAngle];
};

/* Find segment with maximum angle to a given lastSegment */
var findMaxSegments = function (lastSegment, segments) {
    var maxAngle = 0;
    var maxIndex = -1;
    for (var segmentId = 0; segmentId < segments.length; segmentId++) {
        var currentAngle = segments[segmentId].angleTo(lastSegment);
        if (currentAngle > maxAngle) {
            maxIndex = segmentId;
            maxAngle = currentAngle;
        }
    }
    return [maxIndex, maxAngle];
};

var computeOutlinePart = function (allPoints, allSegments, angleFinder, hole, reduce) {
    if (allPoints.length === 0 || allSegments.length === 0) {
        return;
    }
    allPoints.sort(comparePoints);
    var lastPoint = allPoints[0];
    var helperPoint = lastPoint.dup();
    /* First last segment is a downwards horizontal segment*/
    helperPoint.subtract(new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(1, 0)));
    var outline = [];
    outline.push(lastPoint);
    var lastSegment = new LineSegment(helperPoint, lastPoint);
    var firstSegment = true;
    do {
        /* Get all segments that are adjacent to the lastPoint and find the segment
         * with maximum or minimum angle */
        var currentSegments = allSegments.filter(function (element) {
            return !lastSegment.eq(element) && (element.point1.eq(lastPoint) || element.point2.eq(lastPoint));
        });
        var foundAngle;
        /* On the first segment, always use the segment with maximum angle, so
         * that all outline parts are traversed anti-clockwise */
        if (firstSegment) {
            foundAngle = findMaxSegments(lastSegment, currentSegments);
        } else {
            foundAngle = angleFinder(lastSegment, currentSegments);
        }
        var index = foundAngle[0];
        var angle = foundAngle[1];
        if (index === -1) {
            break;
        }
        /* If the found segment continues in the same direction, remove the last
         * point, since it provides no additional information - taken out since
         * this complicates computation in evaluation */
        if (angle === 180 && !firstSegment && reduce) {
            outline.pop();
        }
        /* Add the other point of the found segment to the outline*/
        if (currentSegments[index].point1.eq(lastPoint)) {
            outline.push(currentSegments[index].point2);
            lastPoint = currentSegments[index].point2;
        } else {
            outline.push(currentSegments[index].point1);
            lastPoint = currentSegments[index].point1;
        }
        lastSegment = currentSegments[index];
        allSegments = allSegments.filter(function (element) {
            return !lastSegment.eq(element);
        });
        if (firstSegment) {
            firstSegment = false;
        }
    } while (!lastPoint.eq(allPoints[0]) || (!outlineContainsAll(outline, allPoints) && !hole));
    /* When the last point is equal to the first it can be deleted */
    outline.pop();
    return [outline, allSegments];
};

var computeHole = function (allPoints, allSegments, reduce) {
    if (allPoints.length === 0 || allSegments.length === 0) {
        return;
    }
    /* Filter out all points and segment that cannot be part of a closed sequence
     * of line segments anymore (all holes consist of such a sequence */
    var numPointsBefore = allSegments.length * 2;
    var numPointsAfter = 0;
    while (numPointsBefore != numPointsAfter) {
        numPointsBefore = allSegments.length * 2;
        var remainingPoints = [];
        for (var segmentsId = 0; segmentsId < allSegments.length; segmentsId++) {
            remainingPoints.push(allSegments[segmentsId].point1);
            remainingPoints.push(allSegments[segmentsId].point2);
        }
        /* Throw out segments where the endpoint occurs just once */
        allSegments = allSegments.filter(function (element) {
            return bothPointsMultipleTimes(remainingPoints, element.point1, element.point2);
        });
        /* Number of Points to consider changed if numPointsAfter is smaller
         * before */
        numPointsAfter = allSegments.length * 2;
    }
    allPoints = eliminateDuplicates(remainingPoints, comparePoints, true);
    /* Use a minimum angle for holes */
    return computeOutlinePart(allPoints, allSegments, findMinSegments, true, reduce);
};

var computeOutline = function (tans, reduce) {
    /* First calculate all line segments involved in the tangram. These line
     * segments are the segments of each individual tan however split up at points
     * from other tans */
    var outline = [];
    var outlineId = 0;
    var allPoints = getAllPoints(tans);
    var allSegments = computeSegments(allPoints, tans);
    var outlinePart = computeOutlinePart(allPoints, allSegments, findMaxSegments, false, reduce);
    outline[outlineId] = outlinePart[0];
    allSegments = outlinePart[1];
    var area = outlineArea(outline[0]);
    /* Compute possible holes */
    while ((!area.eq(areaSum) && area.toFloat() > 576) || !outlineContainsAll(outline[0], allPoints)) {
        outlineId++;
        outlinePart = computeHole(allPoints, allSegments, findMinSegments);
        if (typeof outlinePart === 'undefined') {
            /* Occurs for tangrams that consists of not connected, thus should
             * only occur when placing tans, and the result is not connected yet */
            return;
        }
        outline[outlineId] = outlinePart[0];
        allSegments = outlinePart[1];
        area.subtract(outlineArea(outline[outlineId]));
    }
    return outline;
};

var computeBoundingBox = function (tans, outline) {
    if (typeof outline === "undefined") {
        outline = getAllPoints(tans);
    } else {
        outline = outline[0];
    }
    var minX = new IntAdjoinSqrt2(100, 0);
    var minY = new IntAdjoinSqrt2(100, 0);
    var maxX = new IntAdjoinSqrt2(-100, 0);
    var maxY = new IntAdjoinSqrt2(-100, 0);
    /* Find min and max x and y coordinates */
    for (var pointId = 0; pointId < outline.length; pointId++) {
        var currentX = outline[pointId].x;
        var currentY = outline[pointId].y;
        if (currentX.compare(minX) < 0) minX = currentX;
        if (currentY.compare(minY) < 0) minY = currentY;
        if (currentX.compare(maxX) > 0) maxX = currentX;
        if (currentY.compare(maxY) > 0) maxY = currentY;
    }
    return [minX, minY, maxX, maxY];
};

/* Returns 1 if the given point is inside the polygon given by outline,
 * return -1 if the point lies on the outline and 0 is the point lies on the outline */
var containsPoint = function (outline, point) {
    /* Compute the winding number for the given point and the polygon, which
     * counts how often the polygon "winds" around the point. The point lies
     * outside, only when the winding number is 0 */
    var winding = 0;
    for (var pointId = 0; pointId < outline.length; pointId++) {
        var firstPoint = outline[pointId];
        var secondPoint = pointId === outline.length - 1 ? outline[0] : outline[(pointId + 1)];
        /* Check each segment for containment */
        if (point.eq(firstPoint) || point.eq(secondPoint)
            || new LineSegment(firstPoint, secondPoint).onSegment(point)) {
            return 0;
        }
        /* Line segments are only considered if they are either pointing upward or
         * downward (therefore excluding horizontal lines) and if the intersection
         * point is strictly to the right of the point, for upwards segments,
         * this means that the point must lie to the left of the segment for downwards
         * segments, this means that the point must lie to the right of the segment
         * (when looking into the segment direction) */
        if (outline[pointId].y.compare(point.y) <= 0) {
            /* Upwards edge */
            if (secondPoint.y.compare(point.y) === 1
                && relativeOrientation(secondPoint, point, firstPoint) > 0) {
                winding++;
            }
        } else {
            /* Downwards edge */
            if (secondPoint.y.compare(point.y) <= 0
                && relativeOrientation(secondPoint, point, firstPoint) < 0) {
                winding--;
            }
        }
    }
    return (winding === 0) ? -1 : 1;
};

// === evaluation.js ===
/**
 * Class for computation of evaluation measures, contains different measures
 * and final value of the evaluation function
 */

var evaluationMode = 0;
var faculty = [1,1, 2, 6, 24, 120, 720, 5040, 40320];

function Evaluation(tans, outline) {
    /* Vertices of the whole outline: between 3 and 29 (23+6)) */
    this.outlineVertices = 0;
    /* Vertices of the outer outline (not including holes): between 3 and 29 (23+6) */
    this.outerOutlineVertices = 0;
    /* Number of Holes: between 0 and 3*/
    this.numHoles = 0;
    /* Area of all holes: between 0 and ? */
    this.holeArea = 0;
    /* Number of vertices of the holes: between */
    this.holeVertices = 0;
    /* Type of the holes: 0 if there are no holes, 1 if all holes are inner holes
     * (their vertices do not touch the outer outline, 2 if all holes are touch
     * the outer outline and 3 in a mixed case */
    this.holeType = 0;
    /* Perimeter of the outer outline */
    this.perimeter = 0;
    /* Longest edge of the outer outline, can be at 24 max since outline points
     * on segments that continue are kept -> does not matter since shortest
     * longest Edge is interesting (?) */
    this.longestEdge = 0;
    /* Shortest edge of the outer outline */
    this.shortestEdge = 0;
    /* Range in x and y */
    this.rangeX = 0;
    this.rangeY = 0;
    /* Percentage of how much area the tangram covers of the convex hull */
    this.convexPercentage = 0;
    /* Size of the convex hull */
    this.convexHullArea = 0;
    /* Number of symmetry axes (x/y-axes): between 0 and 2 */
    this.symmetry = 0;
    /* Parts of the outline that are attached to the remainder only by one
     * other point: between 0 and 6 */
    this.hangingPieces = 0;
    /* Number of Edges that occur twice */
    this.matchedEdges = 0;
    /* Number of pairs of vertices in the same place */
    this.matchedVertices = 0;
    //this.finalEvaluation = 0;
    this.computeEvaluation(tans, outline);
}

/* TODO */
Evaluation.prototype.getValue = function (mode) {
    if (typeof mode === 'undefined') {
        mode = 0;
    }
    var evaluation;
    switch (evaluationMode) {
        case 0:
            /* Order according to a high convex percentage */
            evaluation = 1.0 - this.convexPercentage;
            break;
        case 1:
            /* Order according to a low number of outline vertices */
            evaluation = this.outlineVertices;
            break;
        case 2:
            /* Order according to a low number of outer Outline vertices */
            evaluation = this.outerOutlineVertices;
            break;
        case 3:
            /* Order according to a small perimeter */
            evaluation = this.perimeter;
            break;
        case 4:
            /* Order according to a high number of matched Vertices */
            evaluation = - this.matchedVertices;
            break;
        case 5:
            /* Order according to both a low number of outer outline vertices
             * and a high convex percentage */
            evaluation = (this.outerOutlineVertices - 3) / 26 + 1.0-this.convexPercentage ;
        default:
            evaluation = 0;
    }
    return evaluation
};

/* Convex hull for less than three points */
Evaluation.prototype.computeConvexHullLess3Points = function (points) {
    if (points.length <= 1) {
        return points;
    }
    if (points[0].eq(points[1])) {
        points.pop();
    }
    return points;
};

Evaluation.prototype.computeConvexHull = function (points, upperLeft) {
    if (points.length <= 2) {
        return this.computeConvexHullLess3Points(points);
    }
    /* Sort all points according to their polar angle to the most upper left most point */
    // Preserve the boundary order: callers may pass the live SVG outline.
    points = points.slice().sort(function (pointA, pointB) {
        var angleA = clipAngle(pointA.dup().subtract(upperLeft).angle());
        var angleB = clipAngle(pointB.dup().subtract(upperLeft).angle());
        /* Put the one with the smaller angle first, if the angle is the same, put
         * the one with the smaller distance to  */
        var equal = numberEq(angleA, angleB);
        var distanceA = pointA.distance(upperLeft);
        var distanceB = pointB.distance(upperLeft);
        if (equal && numberEq(distanceA, distanceB)) {
            return 0;
        } else if ((!equal && angleA < angleB) || (equal && distanceA < distanceB)) {
            return -1;
        } else {
            return 1;
        }
    });
    var filteredPoints = [points[0]];
    /* Remove all points with the same polar angle (except the one furthest away
     * from upperLeft */
    for (var pointId = 1; pointId < points.length-1; pointId++) {
        filteredPoints.push(points[pointId]);
        if (numberEq(points[pointId].dup().subtract(upperLeft).angle(),
                points[pointId+1].dup().subtract(upperLeft).angle())) {
            filteredPoints.pop();
        }
    }
    filteredPoints.push(points[pointId]);
    if (filteredPoints.length <= 2) {
        return this.computeConvexHullLess3Points(filteredPoints);
    }
    var convexHull = [];
    convexHull.push(filteredPoints[0]);
    convexHull.push(filteredPoints[1]);
    /* Check if adding the next point leads to a concave path (last added point
     * is left of segment between the second to last added point and the new point */
    for (pointId = 2; pointId < filteredPoints.length; pointId++) {
        while (convexHull.length > 1 && relativeOrientation
        (convexHull[convexHull.length-1], filteredPoints[pointId], convexHull[convexHull.length-2]) <= 0) {
            convexHull.pop();
        }
        convexHull.push(filteredPoints[pointId]);
    }
    return convexHull;
};

/* Compare functions used symmetry calculations */
var horizontalCompare = function (center){
    return function (pointA, pointB){
        var distanceA = pointA.y.distance(center.y);
        var distanceB = pointB.y.distance(center.y);
        var compareDistance = distanceA.compare(distanceB);
        if (compareDistance === 0){
            return pointA.x.compare(pointB.x);
        } else {
            return compareDistance;
        }
    };
};

var verticalCompare = function (center){
    return function (pointA, pointB){
        var distanceA = pointA.x.distance(center.x);
        var distanceB = pointB.x.distance(center.x);
        var compareDistance = distanceA.compare(distanceB);
        if (compareDistance === 0){
            return pointA.y.compare(pointB.y);
        } else {
            return compareDistance;
        }
    };
};


Evaluation.prototype.computeEvaluation = function (tans, outline) {
    /* Number of vertices in the outer outline is given by the first outline in
     * the outline array, this counts vertices that occur multiple times also
     * multiple times */
    this.outerOutlineVertices = outline[0].length;

    /* If there are holes, they are saved in the outline array starting at index
     * 1, if there are none, the length of the outline array is 1 */
    this.numHoles = outline.length - 1;
    for (var outlineId = 0; outlineId < outline.length; outlineId++) {
        if (outlineId != 0) {
            this.holeArea += outlineArea(outline[outlineId]).toFloat();
            this.holeVertices += outline[outlineId].length;
        }
        this.outlineVertices += outline[outlineId].length;
    }
    /* Longest and shortest edge in the outer outline */
    this.longestEdge = -1;
    this.shortestEdge = 60;
    var currentEdge;
    for (var outerPointId = 0; outerPointId < outline[0].length; outerPointId++) {
        if (outerPointId != outline[0].length -1){
            currentEdge = outline[0][outerPointId].distance(outline[0][outerPointId + 1]);
            /* Point occurs multiple times in outer outline */
        } else {
            currentEdge = outline[0][outerPointId].distance(outline[0][0]);
        }
        if (currentEdge > this.longestEdge) {
            this.longestEdge = currentEdge;
        }
        if (currentEdge < this.shortestEdge) {
            this.shortestEdge = currentEdge;
        }
        this.perimeter += currentEdge;
    }
    var unreducedOutline = computeOutline(tans, false)[0];
    for (var outerPointId = 0; outerPointId < unreducedOutline[0].length; outerPointId++) {
        if (unreducedOutline[outerPointId].eq(unreducedOutline[outerPointId + 1])) {
            this.hangingPieces++;
        }
    }

    for (var outlineId = 1; outlineId < unreducedOutline.length; outlineId++){
        var innerTouch = false;
        for (var innerPointId = 0; innerPointId < unreducedOutline[outlineId].length; innerPointId++){
            for (var outerPointId = 0; outerPointId < unreducedOutline[0].length; outerPointId++) {
                innerTouch = innerTouch || unreducedOutline[0][outerPointId].eq(unreducedOutline[outlineId][innerPointId])
            }
            if (innerTouch) {
                break;
            }
        }
        switch (this.holeType){
            // This is the first hole being processed
            case 0:
                if (innerTouch) {
                    this.holeType = 2;
                } else {
                    this.holeType = 1;
                }
                break;
            // Another hole was completely inside
            case 1:
                if (innerTouch){
                    this.holeType = 3;
                }
                break;
            // Another touched the outline
            case 2:
                if (!innerTouch){
                    this.holeType = 3;
                }
                break;
            default:
                break;
        }
    }

    var boundingBox = computeBoundingBox(tans, outline);
    this.rangeX = boundingBox[2].dup().subtract(boundingBox[0]).toFloat();
    this.rangeY = boundingBox[3].dup().subtract(boundingBox[1]).toFloat();
    var center = new Point();
    center.x = boundingBox[0].dup().add(boundingBox[2]).scale(0.5);
    center.y = boundingBox[1].dup().add(boundingBox[3]).scale(0.5);

    var upperPoints = [];
    var lowerPoints = [];
    var leftPoints = [];
    var rightPoints = [];
    for (outerPointId = 0; outerPointId < outline[0].length; outerPointId++) {
        var compareX = outline[0][outerPointId].x.compare(center.x);
        var compareY = outline[0][outerPointId].y.compare(center.y);
        if (compareX < 0){
            leftPoints.push(outline[0][outerPointId]);
        } else if (compareX > 0) {
            rightPoints.push(outline[0][outerPointId]);
        }
        if (compareY < 0){
            upperPoints.push(outline[0][outerPointId]);
        } else if (compareY > 0) {
            lowerPoints.push(outline[0][outerPointId]);
        }
    }

    upperPoints.sort(horizontalCompare(center));
    lowerPoints.sort(horizontalCompare(center));
    leftPoints.sort(verticalCompare(center));
    rightPoints.sort(verticalCompare(center));
    var symmetryReject = false;
    if (upperPoints.length == lowerPoints.length){
        for (pointId = 0; pointId < upperPoints.length; pointId++){
            if (!upperPoints[pointId].x.eq(lowerPoints[pointId].x)
                || !upperPoints[pointId].y.distance(center.y).eq(lowerPoints[pointId].y.distance(center.y))) {
                symmetryReject = true;
                break;
            }
        }
    } else {
        symmetryReject = true;
    }
    if (!symmetryReject){
        this.symmetry++;
    }

    symmetryReject = false;
    if (leftPoints.length == rightPoints.length){
        for (pointId = 0; pointId < leftPoints.length; pointId++){
            if (!leftPoints[pointId].y.eq(rightPoints[pointId].y)
                || !leftPoints[pointId].x.distance(center.x).eq(rightPoints[pointId].x.distance(center.x))) {
                symmetryReject = true;
                break;
            }
        }
    } else {
        symmetryReject = true;
    }
    if (!symmetryReject){
        this.symmetry++;
    }
    /* Similar to segments computation in outline computation */
    var allPoints = getAllPoints(tans);
    var occurrences = [];
    for ( pointId = 0; pointId < allPoints.length; pointId++) {
        occurrences.push(0);
    }
    var allSegments = [];
    var currentSegments;
    var currentPoints;
    for (var tanId = 0; tanId < tans.length; tanId++) {
        /* For the line segment of each tan, check if there exist points from
         * other tans on the segment, if that is the case, split the segment at
         * these points */
        currentSegments = tans[tanId].getSegments();
        for (var segmentId = 0; segmentId < currentSegments.length; segmentId++) {
            var splitPoints = [];
            for (var pointId = 0; pointId < allPoints.length; pointId++) {
                if (currentSegments[segmentId].onSegment(allPoints[pointId])) {
                    splitPoints.push(allPoints[pointId]);
                }
                if (currentSegments[segmentId].point1.eq(allPoints[pointId]) ||
                    currentSegments[segmentId].point2.eq(allPoints[pointId])) {
                    occurrences[pointId]++;
                }
            }
            allSegments = allSegments.concat(currentSegments[segmentId].split(splitPoints));
        }
    }
    /* Count pairs of points that coincide */
    for (var pointId = 0; pointId < allPoints.length; pointId++) {
        occurrences[pointId] /= 2;
        if (occurrences[pointId] > 1){
            this.matchedVertices += faculty[occurrences[pointId] - 1];
        }
    }

    var numSegmentsBefore = allSegments.length;
    /* Throw out all line segments that occur twice */
    allSegments = eliminateDuplicates(allSegments, compareLineSegments, false);
    this.matchedEdges = (numSegmentsBefore - allSegments.length)/2;
    var convexHull = this.computeConvexHull(outline[0], allPoints.sort(comparePointsYX)[0]);
    this.convexHullArea = outlineArea(convexHull).toFloat();
    this.convexPercentage = 576/this.convexHullArea;
};

// === tangram.js ===
/* Constructor: array of the 7 tan pieces, in order: BigTriangle, 2. Big Triangle
 * MediumTriangle, SmallTriangle, 2. SmallTriangle, */
function Tangram(tans) {
    this.tans = tans.sort(function (a, b) {
        return a.tanType - b.tanType;
    });
    /* Outline is an array of points describing the outline of the tangram */
    this.outline = computeOutline(this.tans, true);
    if (typeof this.outline != 'undefined') {
        this.evaluation = new Evaluation(this.tans, this.outline);
    }
}

/* Calculates the center of the bounding box of a tangram */
Tangram.prototype.center = function () {
    var center = new Point();
    var boundingBox = computeBoundingBox(this.tans, this.outline);
    center.x = boundingBox[0].dup().add(boundingBox[2]).scale(0.5);
    center.y = boundingBox[1].dup().add(boundingBox[3]).scale(0.5);
    return center;
};

/* Centers the tangram, so that its center is position at (30,30) */
Tangram.prototype.positionCentered = function () {
    var center = new Point(new IntAdjoinSqrt2(30, 0), new IntAdjoinSqrt2(30, 0));
    center.subtract(this.center());
    for (var tansId = 0; tansId < this.tans.length; tansId++) {
        this.tans[tansId].anchor.translate(center.x, center.y);
    }
    this.outline = computeOutline(this.tans, true);
};

/* Create an SVG element with the outline of this tangram */
Tangram.prototype.toSVGOutline = function (elementName) {
    var tangramSVG = document.createElementNS("http://www.w3.org/2000/svg", "g");
    var shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
    /* Add each outline point to the path */
    var pathdata = "M " + this.outline[0][0].toFloatX() + ", " + this.outline[0][0].toFloatY() + " ";
    for (var pointId = 1; pointId < this.outline[0].length; pointId++) {
        pathdata += "L " + this.outline[0][pointId].toFloatX() + ", " + this.outline[0][pointId].toFloatY() + " ";
    }
    pathdata += "Z ";
    shape.setAttributeNS(null, "fill", '#3299BB');
    for (var outlineId = 1; outlineId < this.outline.length; outlineId++) {
        pathdata += "M " + this.outline[outlineId][0].toFloatX() + ", " + this.outline[outlineId][0].toFloatY() + " ";
        for (var pointId = 1; pointId < this.outline[outlineId].length; pointId++) {
            pathdata += "L " + this.outline[outlineId][pointId].toFloatX() + ", " + this.outline[outlineId][pointId].toFloatY() + " ";
        }
        pathdata += "Z";
    }
    shape.setAttributeNS(null, "d", pathdata);
    /* Set fill-rule for correctly displayed holes */
    shape.setAttributeNS(null, "fill-rule", "evenodd");
    tangramSVG.appendChild(shape);

    /*Test convex hull */
    /*var allPoints = getAllPoints(this.tans);
    allPoints = allPoints.sort(comparePointsYX);
    var convexHull = this.evaluation.computeConvexHull(this.outline[0],allPoints[0]);
    var pathdataHull = "M " + convexHull[0].toFloatX() + ", " + convexHull[0].toFloatY() + " ";
    for (var i = 1; i < convexHull.length; i++) {
        pathdataHull += "L " + convexHull[i].toFloatX() + ", " + convexHull[i].toFloatY() + " ";
    }
    pathdataHull += "Z ";
    var hull = document.createElementNS("http://www.w3.org/2000/svg", "path");
    hull.setAttributeNS(null, "stroke", '#FF9900');
    hull.setAttributeNS(null, "stroke-width", '0.45');
    hull.setAttributeNS(null, "fill", 'none');
    hull.setAttributeNS(null, "d", pathdataHull);
    tangramSVG.appendChild(hull);*/

    /* Clear old content */
    var element = document.getElementById(elementName);
    while (element.firstChild) {
        element.removeChild(element.firstChild);
    }
    /* Add new tangram */
    element.appendChild(tangramSVG);
};

/* Create svg element for each tan */
Tangram.prototype.toSVGTans = function (elementName) {
    var tangramSVG = document.createElementNS("http://www.w3.org/2000/svg", "g");
    for (var i = 0; i < this.tans.length; i++) {
        var shape = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        shape.setAttributeNS(null, "points", this.tans[i].toSVG());
        shape.setAttributeNS(null, "fill", '#FF9900');
        shape.setAttributeNS(null, "stroke", "#3299BB");
        shape.setAttributeNS(null, "stroke-width", "0.05");
        tangramSVG.appendChild(shape);
    }
    document.getElementById(elementName).appendChild(tangramSVG);
};

/* Comparison of tangrams for sorting */
var compareTangrams = function (tangramA, tangramB) {
    return tangramA.evaluation.getValue() - tangramB.evaluation.getValue();
};

// === generator.js ===
/* Maximum range in x/y a tangram can have, maximum it should be set to is 60 */
var range = new IntAdjoinSqrt2(50, 0);
/* Addend by which "probability" of an orientation is increased when segments
 * align */
var increaseProbability = 50;

var checkNewTan = function (currentTans, newTan) {
    /* For each point of the new piece, check if it overlaps with already placed
     * tans */
    var points = newTan.getPoints();
    /* Use inside points to detect exact alignment of one piece in another */
    var allTanPoints = points.concat(newTan.getInsidePoints());
    for (var tansId = 0; tansId < currentTans.length; tansId++) {
        var currentPoints = currentTans[tansId].getPoints();
        var onSegmentCounter = 0;
        for (var pointId = 0; pointId < allTanPoints.length; pointId++) {
            var contains = containsPoint(currentPoints, allTanPoints[pointId]);
            if (contains === 1) {
                return false;
            } else if (contains === 0) {
                onSegmentCounter++;
            }
        }
        /* If more than 3 points of the new tan lie on one of the already placed
         * tans, there must be an overlap */
        if (onSegmentCounter >= 3) {
            return false;
        }
        /* Apply the same check the other way around: and already placed piece
         * lies inside the new piece */
        onSegmentCounter = 0;
        currentPoints = currentPoints.concat(currentTans[tansId].getInsidePoints());
        for (pointId = 0; pointId < currentPoints.length; pointId++) {
            contains = containsPoint(points, currentPoints[pointId]);
            if (contains === 1) {
                return false;
            } else if (contains === 0) {
                onSegmentCounter++;
            }
        }
        if (onSegmentCounter >= 3) {
            return false;
        }
    }
    /* Check if any of the segments of the already placed tans  is intersected
     * by any of the line segments of the new tan */
    var tanSegments = newTan.getSegments();
    for (var segmentId = 0; segmentId < tanSegments.length; segmentId++) {
        for (tansId = 0; tansId < currentTans.length; tansId++) {
            var otherSegments = currentTans[tansId].getSegments();
            for (var otherSegmentsId = 0; otherSegmentsId < otherSegments.length; otherSegmentsId++) {
                if (tanSegments[segmentId].intersects(otherSegments[otherSegmentsId])) {
                    return false;
                }
            }
        }
    }
    /* Check if placement of newTan results in a tangram with a to large range
     * assuming that tangrams with a too large range are not interesting */
    var newTans = currentTans.slice(0);
    newTans[currentTans.length] = newTan;
    var boundingBox = computeBoundingBox(newTans);
    if (boundingBox[2].dup().subtract(boundingBox[0]).compare(range) > 0
        || boundingBox[3].dup().subtract(boundingBox[1]).compare(range) > 0) {
        return false;
    }
    return true;
};

/* Function to randomly generate a tangram by sampling orientation at the beginning */
var generateTangram = function () {
    /* Generate an order in which the tan pieces are to be placed and an orientation
     * for each piece */
    var flipped = Math.floor(nextRandom() * 2);
    var tanOrder = [0, 0, 1, 2, 2, 3, 4 + flipped];
    tanOrder = shuffleArray(tanOrder);
    var orientations = [];
    for (var tanId = 0; tanId < 7; tanId++) {
        orientations[tanId] = Math.floor((nextRandom() * numOrientations));
    }
    /* Place the first tan, as defined in tanOrder, at the center the drawing space */
    var tans = [];
    var anchor = new Point(new IntAdjoinSqrt2(30, 0), new IntAdjoinSqrt2(30, 0));
    tans[0] = new Tan(tanOrder[0], anchor, orientations[0]);
    /* For each remaining piece to be placed, determine one of the points of the
     * outline of the already placed pieces as the connecting point to the new
     * piece */
    for (tanId = 1; tanId < 7; tanId++) {
        var allPoints = getAllPoints(tans);
        var tanPlaced = false;
        var counter = 0;
        while (!tanPlaced) {
            anchor = allPoints[Math.floor(nextRandom() * allPoints.length)].dup();
            /* Try each possible point of the new tan as a connecting points and
             * take the first one that does not result in an overlap */
            var pointId = 0;
            var pointOrder = (tanOrder[tanId] < 3) ? [0, 1, 2] : [0, 1, 2, 3];
            pointOrder = shuffleArray(pointOrder);
            do {
                var newTan;
                /* If the connecting point is not the anchor, the anchor position
                 * has to be calculated from the direction vectors for that tan
                 * type and orientation */
                if (pointOrder[pointId] === 0) {
                    newTan = new Tan(tanOrder[tanId], anchor, orientations[tanId]);
                } else {
                    var tanAnchor = anchor.dup().subtract(Directions[tanOrder[tanId]]
                        [orientations[tanId]][pointOrder[pointId] - 1]);
                    newTan = new Tan(tanOrder[tanId], tanAnchor, orientations[tanId]);
                }
                /* Place the tan if it does not overlap with already placed tans */
                if (checkNewTan(tans, newTan)) {
                    tans[tanId] = newTan;
                    tanPlaced = true;
                }
                pointId++;
            } while (!tanPlaced && pointId < ((tanOrder[tanId] < 3) ? 3 : 4));
            /* Try again if process has run into infinity loop -> choose new
             * connecting point */
            counter++;
            if (counter > 100) {
                console.log("Infinity loop!");
                return generateTangram();
            }
        }
    }
    return new Tangram(tans);
};

/* Given an array of values, normalize the values so that sum of all values is 1*/
var normalizeProbability = function (distribution) {
    var sum = 0;
    for (var index = 0; index < distribution.length; index++) {
        sum += distribution[index];
    }
    if (numberEq(sum, 0)) return;
    for (index = 0; index < distribution.length; index++) {
        distribution[index] /= sum;
    }
    return distribution;
};

/* For a given number of already placed tans and a point at which a new tan is
 * supposed to be places, compute in which orientations segments align of already
 * placed tans align with segments of the new tan and increase the probability
 * of those tans accordingly */
var computeOrientationProbability = function (tans, point, tanType, pointId, allSegments) {
    var distribution = [];
    var segmentDirections = [];
    /* Get directions of the segments that are adjacent with the given connecting
     * point in a way that the directions point to the respective other point */
    for (var segmentId = 0; segmentId < allSegments.length; segmentId++) {
        if (allSegments[segmentId].point1.eq(point)) {
            segmentDirections.push(allSegments[segmentId].direction());
        } else if (allSegments[segmentId].point2.eq(point)) {
            segmentDirections.push(allSegments[segmentId].direction().neg());
        }
    }
    /* Segments align is the direction vectors are a multiple of each other */
    for (var orientId = 0; orientId < numOrientations; orientId++) {
        distribution.push(1);
        for (segmentId = 0; segmentId < segmentDirections.length; segmentId++) {
            if (segmentDirections[segmentId].multipleOf(SegmentDirections[tanType][orientId][pointId][0])) {
                distribution[orientId] += increaseProbability;
            }
            if (segmentDirections[segmentId].multipleOf(SegmentDirections[tanType][orientId][pointId][1])) {
                distribution[orientId] += increaseProbability;
            }
        }
    }
    return normalizeProbability(distribution);
};

/* Assumes that the sum of all values in distribution is 1 */
var sampleOrientation = function (distribution) {
    /* Generate value between 0 and 1 */
    var sample = nextRandom();
    /* Successively compute accumulated distribution and return if sample is
     * smaller than the accumulated value -> then falls into the interval for
     * that index */
    distribution = distribution.slice(0);
    if (sample < distribution[0]) return 0;
    for (var index = 1; index < numOrientations; index++) {
        distribution[index] += distribution[index - 1];
        if (sample <= distribution[index]) {
            return index;
        }
    }
    return numOrientations - 1;
};

/* Add the points of the new tan to an array of points of the already placed
 * tans */
var updatePoints = function (currentPoints, newTan) {
    var newPoints = newTan.getPoints();
    currentPoints = currentPoints.concat(newPoints);
    return eliminateDuplicates(currentPoints, comparePoints, true);
};

/* Add the segments of the new tan to an array of segments of the already placed
 * tans while also splitting the segments of points */
var updateSegments = function (currentSegments, newTan) {
    /* Only the points of the new Tan can split any of the already present segments */
    var newPoints = newTan.getPoints();
    var allSegments = [];
    /* Check for each segment if it should be split by any of the new points */
    for (var segmentId = 0; segmentId < currentSegments.length; segmentId++) {
        var splitPoints = [];
        for (var pointId = 0; pointId < newPoints.length; pointId++) {
            if (currentSegments[segmentId].onSegment(newPoints[pointId])) {
                splitPoints.push(newPoints[pointId]);
            }
        }
        allSegments = allSegments.concat(currentSegments[segmentId].split(splitPoints));
    }
    /* Add the segments of the new tan and than delete duplicates */
    allSegments = allSegments.concat(newTan.getSegments());
    allSegments = eliminateDuplicates(allSegments, compareLineSegments, true);
    return allSegments;
};

/* Function to randomly generate a tangram with more overlapping edges */
var generateTangramEdges = function () {
    /* Generate an order in which the tan pieces are to be placed and decide on
     * whether the parallelogram is flipped or not */
    var flipped = Math.floor(nextRandom() * 2);
    var tanOrder = [0, 0, 1, 2, 2, 3, 4 + flipped];
    tanOrder = shuffleArray(tanOrder);
    var orientation = Math.floor((nextRandom() * numOrientations));
    /* Place the first tan, as defined in tanOrder, at the center the drawing space
     * with the just sampled orientation */
    var tans = [];
    var anchor = new Point(new IntAdjoinSqrt2(30, 0), new IntAdjoinSqrt2(30, 0));
    tans[0] = new Tan(tanOrder[0], anchor, orientation);
    var allPoints = tans[0].getPoints();
    var allSegments = tans[0].getSegments();
    for (var tanId = 1; tanId < 7; tanId++) {
        var tanPlaced = false;
        var counter = 0;
        while (!tanPlaced) {
            /* Choose point at which new tan is to be attached */
            anchor = allPoints[Math.floor(nextRandom() * allPoints.length)].dup();
            /* Choose point of the new tan that will be attached to that point */
            var pointId = 0;
            var pointOrder = (tanOrder[tanId] < 3) ? [0, 1, 2] : [0, 1, 2, 3];
            pointOrder = shuffleArray(pointOrder);
            do {
                var newTan;
                /* Compute probability distribution for orientations */
                var orientationDistribution = computeOrientationProbability(tans, anchor,
                    tanOrder[tanId], pointOrder[pointId], allSegments);
                /* Sample a new orientation */
                while (typeof orientationDistribution != 'undefined' && !tanPlaced) {
                    orientation = sampleOrientation(orientationDistribution);
                    if (pointOrder[pointId] === 0) {
                        newTan = new Tan(tanOrder[tanId], anchor, orientation);
                    } else {
                        var tanAnchor = anchor.dup().subtract(Directions[tanOrder[tanId]]
                            [orientation][pointOrder[pointId] - 1]);
                        newTan = new Tan(tanOrder[tanId], tanAnchor, orientation);
                    }
                    if (checkNewTan(tans, newTan)) {
                        tans[tanId] = newTan;
                        tanPlaced = true;
                        allPoints = updatePoints(allPoints, newTan);
                        allSegments = updateSegments(allSegments, newTan);
                    }
                    /* Set probability of the just failed orientation to 0, so it
                     * is not chosen again */
                    orientationDistribution[orientation] = 0;
                    orientationDistribution = normalizeProbability(orientationDistribution);
                }
                pointId++;
            } while (!tanPlaced && pointId < ((tanOrder[tanId] < 3) ? 3 : 4));
            counter++;
            /* Try again - can this ever happen? */
            if (counter > 100) {
                console.log("Infinity loop!");
                return generateTangramEdges();
            }
        }
    }
    return new Tangram(tans);
};

/* Generate a given number of tangrams, after each generation send a message to
 * the main script, at the end of generation sort tangrams and send the tans of
 * the first six as JSON string */
var generateTangrams = function (number) {
    generating = true;
    var generated = [];
    for (var index = 0; index < number; index++) {
        generated[index] = generateTangramEdges();
        self.postMessage(index);
        /* Clean up objects - delete keys that have just been set to avoid
         * computing these properties multiple times */
        for (var tanId = 0; tanId < 7; tanId++) {
            delete generated[index].tans[tanId].points;
            delete generated[index].tans[tanId].segments;
            delete generated[index].tans[tanId].insidePoints;
        }
    }
    if (!evalMode){
        generated = generated.sort(compareTangrams);
    }
    generating = false;
    for (var index = 0; index < number; index++) {
        self.postMessage(JSON.stringify(generated[index].tans));
    }
    evalMode = false;
    self.postMessage("Generating done!");
};

/* Receive the starting message from the main script, where the data of the
 * event is the number of tangrams to be generated, also send message back that
 * Worker has started - if message with  */


// === exampleTangrams.js ===
/* Definition of some example tangrams */

/* Test tangram - Square */
var anchorBT1 = new Point(new IntAdjoinSqrt2(12, 0), new IntAdjoinSqrt2(12, 0));
var bigTriangle1 = new Tan(0, anchorBT1, 1);
var anchorBT2 = new Point(new IntAdjoinSqrt2(12, 0), new IntAdjoinSqrt2(12, 0));
var bigTriangle2 = new Tan(0, anchorBT2, 7);
var anchorM = new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 0));
var mediumTriangle = new Tan(1, anchorM, 0);
var anchorST1 = new Point(new IntAdjoinSqrt2(6, 0), new IntAdjoinSqrt2(18, 0));
var smallTriangle1 = new Tan(2, anchorST1, 3);
var anchorST2 = new Point(new IntAdjoinSqrt2(12, 0), new IntAdjoinSqrt2(12, 0));
var smallTriangle2 = new Tan(2, anchorST2, 5);
var anchorS = new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(12, 0));
var square = new Tan(3, anchorS, 7);
var anchorP = new Point(new IntAdjoinSqrt2(24, 0), new IntAdjoinSqrt2(0, 0));
var parallelogram = new Tan(5, anchorP, 4);

var squareTangram = new Tangram([bigTriangle1, bigTriangle2, mediumTriangle, smallTriangle1, smallTriangle2, square, parallelogram]);

/* Test tangram - Swan */
var anchorBT1_2 = new Point(new IntAdjoinSqrt2(-6, 12), new IntAdjoinSqrt2(30, 6));
var bigTriangle1_2 = new Tan(0, anchorBT1_2, 6);
var anchorBT2_2 = new Point(new IntAdjoinSqrt2(6, 12), new IntAdjoinSqrt2(42, -6));
var bigTriangle2_2 = new Tan(0, anchorBT2_2, 5);
var anchorM_2 = new Point(new IntAdjoinSqrt2(-6, 6), new IntAdjoinSqrt2(30, 0));
var mediumTriangle_2 = new Tan(1, anchorM_2, 7);
var anchorST1_2 = new Point(new IntAdjoinSqrt2(0, 6), new IntAdjoinSqrt2(0, 6));
var smallTriangle1_2 = new Tan(2, anchorST1_2, 4);
var anchorST2_2 = new Point(new IntAdjoinSqrt2(0, 6), new IntAdjoinSqrt2(24, 0));
var smallTriangle2_2 = new Tan(2, anchorST2_2, 3);
var anchorS_2 = new Point(new IntAdjoinSqrt2(0, 6), new IntAdjoinSqrt2(12, 0));
var square_2 = new Tan(3, anchorS_2, 1);
var anchorP_2 = new Point(new IntAdjoinSqrt2(0, 6), new IntAdjoinSqrt2(0, 0));
var parallelogram_2 = new Tan(5, anchorP_2, 2);

var swanTangram = new Tangram([bigTriangle1_2, bigTriangle2_2, mediumTriangle_2, smallTriangle1_2, smallTriangle2_2, square_2, parallelogram_2]);

/* Test tangram - Cat */
var anchorBT1_3 = new Point(new IntAdjoinSqrt2(18, 12), new IntAdjoinSqrt2(30, -6));
var bigTriangle1_3 = new Tan(0, anchorBT1_3, 3);
var anchorBT2_3 = new Point(new IntAdjoinSqrt2(18, 12), new IntAdjoinSqrt2(30, 6));
var bigTriangle2_3 = new Tan(0, anchorBT2_3, 4);
var anchorM_3 = new Point(new IntAdjoinSqrt2(6, 6), new IntAdjoinSqrt2(18, 0));
var mediumTriangle_3 = new Tan(1, anchorM_3, 7);
var anchorST1_3 = new Point(new IntAdjoinSqrt2(6, 0), new IntAdjoinSqrt2(6, 0));
var smallTriangle1_3 = new Tan(2, anchorST1_3, 3);
var anchorST2_3 = new Point(new IntAdjoinSqrt2(6, 0), new IntAdjoinSqrt2(6, 0));
var smallTriangle2_3 = new Tan(2, anchorST2_3, 7);
var anchorS_3 = new Point(new IntAdjoinSqrt2(6, 0), new IntAdjoinSqrt2(6, 0));
var square_3 = new Tan(3, anchorS_3, 1);
var anchorP_3 = new Point(new IntAdjoinSqrt2(6, 0), new IntAdjoinSqrt2(18, 0));
var parallelogram_3 = new Tan(4, anchorP_3, 7);

var catTangram = new Tangram([bigTriangle1_3, bigTriangle2_3, mediumTriangle_3, smallTriangle1_3, smallTriangle2_3, square_3, parallelogram_3]);

/* Test tangram - Bird */
var anchorBT1_4 = new Point(new IntAdjoinSqrt2(24, 0), new IntAdjoinSqrt2(0, 0));
var bigTriangle1_4 = new Tan(0, anchorBT1_4, 1);
var anchorBT2_4 = new Point(new IntAdjoinSqrt2(36, 0), new IntAdjoinSqrt2(12, 0));
var bigTriangle2_4 = new Tan(0, anchorBT2_4, 5);
var anchorM_4 = new Point(new IntAdjoinSqrt2(12, 18), new IntAdjoinSqrt2(12, 6));
var mediumTriangle_4 = new Tan(1, anchorM_4, 3);
var anchorST1_4 = new Point(new IntAdjoinSqrt2(6, 0), new IntAdjoinSqrt2(6, 0));
var smallTriangle1_4 = new Tan(2, anchorST1_4, 1);
var anchorST2_4 = new Point(new IntAdjoinSqrt2(12, 6), new IntAdjoinSqrt2(12, 0));
var smallTriangle2_4 = new Tan(2, anchorST2_4, 2);
var anchorS_4 = new Point(new IntAdjoinSqrt2(12, 6), new IntAdjoinSqrt2(12, 0));
var square_4 = new Tan(3, anchorS_4, 0);
var anchorP_4 = new Point(new IntAdjoinSqrt2(12, 12), new IntAdjoinSqrt2(12, 0));
var parallelogram_4 = new Tan(4, anchorP_4, 0);

var birdTangram = new Tangram([bigTriangle1_4, bigTriangle2_4, mediumTriangle_4, smallTriangle1_4, smallTriangle2_4, square_4, parallelogram_4]);

/* Test tangram - Mountain */
var anchorBT1_5 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(12, 6));
var bigTriangle1_5 = new Tan(0, anchorBT1_5, 4);
var anchorBT2_5 = new Point(new IntAdjoinSqrt2(0, 24), new IntAdjoinSqrt2(12, 6));
var bigTriangle2_5 = new Tan(0, anchorBT2_5, 6);
var anchorM_5 = new Point(new IntAdjoinSqrt2(0, 18), new IntAdjoinSqrt2(12, 0));
var mediumTriangle_5 = new Tan(1, anchorM_5, 7);
var anchorST1_5 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(12, 6));
var smallTriangle1_5 = new Tan(2, anchorST1_5, 6);
var anchorST2_5 = new Point(new IntAdjoinSqrt2(0, 18), new IntAdjoinSqrt2(12, 6));
var smallTriangle2_5 = new Tan(2, anchorST2_5, 6);
var anchorS_5 = new Point(new IntAdjoinSqrt2(0, 18), new IntAdjoinSqrt2(0, 0));
var square_5 = new Tan(3, anchorS_5, 1);
var anchorP_5 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(12, -6));
var parallelogram_5 = new Tan(4, anchorP_5, 1);

var mountainTangram = new Tangram([bigTriangle1_5, bigTriangle2_5, mediumTriangle_5, smallTriangle1_5, smallTriangle2_5, square_5, parallelogram_5]);

/* Test tangram - Arrow */
var anchorBT1_6 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 0));
var bigTriangle1_6 = new Tan(0, anchorBT1_6, 0);
var anchorBT2_6 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 24));
var bigTriangle2_6 = new Tan(0, anchorBT2_6, 6);
var anchorM_6 = new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 12));
var mediumTriangle_6 = new Tan(1, anchorM_6, 7);
var anchorST1_6 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 18));
var smallTriangle1_6 = new Tan(2, anchorST1_6, 2);
var anchorST2_6 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 12));
var smallTriangle2_6 = new Tan(2, anchorST2_6, 4);
var anchorS_6 = new Point(new IntAdjoinSqrt2(0, 18), new IntAdjoinSqrt2(0, 12));
var square_6 = new Tan(3, anchorS_6, 0);
var anchorP_6 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 0));
var parallelogram_6 = new Tan(5, anchorP_6, 3);

var arrowTangram = new Tangram([bigTriangle1_6, bigTriangle2_6, mediumTriangle_6, smallTriangle1_6, smallTriangle2_6, square_6, parallelogram_6]);

var ExampleTangrams = [squareTangram, swanTangram, catTangram, birdTangram, mountainTangram, arrowTangram];

/* Test tangram - Big T */
var anchorBT1_7 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 0));
var bigTriangle1_7 = new Tan(0, anchorBT1_7, 2);
var anchorBT2_7 = new Point(new IntAdjoinSqrt2(0, 18), new IntAdjoinSqrt2(0, 18));
var bigTriangle2_7 = new Tan(0, anchorBT2_7, 3);
var anchorM_7 = new Point(new IntAdjoinSqrt2(0, 18), new IntAdjoinSqrt2(0, 0));
var mediumTriangle_7 = new Tan(1, anchorM_7, 0);
var anchorST1_7 = new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(0, 36));
var smallTriangle1_7 = new Tan(2, anchorST1_7, 6);
var anchorST2_7 = new Point(new IntAdjoinSqrt2(0, 18), new IntAdjoinSqrt2(0, 36));
var smallTriangle2_7 = new Tan(2, anchorST2_7, 2);
var anchorS_7 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 0));
var square_7 = new Tan(3, anchorS_7, 0);
var anchorP_7 = new Point(new IntAdjoinSqrt2(0, 12), new IntAdjoinSqrt2(0, 36));
var parallelogram_7 = new Tan(4, anchorP_7, 1);

var bigT = new Tangram([bigTriangle1_7, bigTriangle2_7, mediumTriangle_7, smallTriangle1_7, smallTriangle2_7, square_7, parallelogram_7]);

/* Test tangram - Big G */
var anchorBT1_8 = new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(12, 0));
var bigTriangle1_8 = new Tan(0, anchorBT1_8, 7);
var anchorBT2_8 = new Point(new IntAdjoinSqrt2(0, 0), new IntAdjoinSqrt2(12, 12));
var bigTriangle2_8 = new Tan(0, anchorBT2_8, 6);
var anchorM_8 = new Point(new IntAdjoinSqrt2(12, 0), new IntAdjoinSqrt2(0, 0));
var mediumTriangle_8 = new Tan(1, anchorM_8, 0);
var anchorST1_8 = new Point(new IntAdjoinSqrt2(-6, 12), new IntAdjoinSqrt2(18, 12));
var smallTriangle1_8 = new Tan(2, anchorST1_8, 5);
var anchorST2_8 = new Point(new IntAdjoinSqrt2(-12, 24), new IntAdjoinSqrt2(12, 0));
var smallTriangle2_8 = new Tan(2, anchorST2_8, 6);
var anchorS_8 = new Point(new IntAdjoinSqrt2(-6, 18), new IntAdjoinSqrt2(18, 36));
var square_8 = new Tan(3, anchorS_8, 6);
var anchorP_8 = new Point(new IntAdjoinSqrt2(-6, 12), new IntAdjoinSqrt2(18, 12));
var parallelogram_8 = new Tan(4, anchorP_8, 7);

var bigG = new Tangram([bigTriangle1_8, bigTriangle2_8, mediumTriangle_8, smallTriangle1_8, smallTriangle2_8, square_8, parallelogram_8]);

/* Test tangram - Arrow: smaller than the other tangrams, to be used for loading
 * animation */
var anchorBT1_9 = new Point(new IntAdjoinSqrt2(5, 0), new IntAdjoinSqrt2(5, -2));
var bigTriangle1_9 = new Tan(0, anchorBT1_9, 2);
var anchorBT2_9 = new Point(new IntAdjoinSqrt2(5, 0), new IntAdjoinSqrt2(5, 2));
var bigTriangle2_9 = new Tan(0, anchorBT2_9, 4);
var anchorM_9 = new Point(new IntAdjoinSqrt2(5, 2), new IntAdjoinSqrt2(5, 0));
var mediumTriangle_9 = new Tan(1, anchorM_9, 3);
var anchorST1_9 = new Point(new IntAdjoinSqrt2(5, 0), new IntAdjoinSqrt2(5, 1));
var smallTriangle1_9 = new Tan(2, anchorST1_9, 0);
var anchorST2_9 = new Point(new IntAdjoinSqrt2(5, 0), new IntAdjoinSqrt2(5, 0));
var smallTriangle2_9 = new Tan(2, anchorST2_9, 6);
var anchorS_9 = new Point(new IntAdjoinSqrt2(5, 0), new IntAdjoinSqrt2(5, 0));
var square_9 = new Tan(3, anchorS_9, 0);
var anchorP_9 = new Point(new IntAdjoinSqrt2(5, 1), new IntAdjoinSqrt2(5, 0));
var parallelogram_9 = new Tan(4, anchorP_9, 5);

var playTangram = new Tangram([bigTriangle1_9, bigTriangle2_9, mediumTriangle_9, smallTriangle1_9, smallTriangle2_9, square_9, parallelogram_9]);

var interesting0 = '[{"tanType":0,"anchor":{"x":{"coeffInt":42,"coeffSqrt":-6},"y":{"coeffInt":30,"coeffSqrt":-6}},"orientation":3},{"tanType":0,"anchor":{"x":{"coeffInt":30,"coeffSqrt":-12},"y":{"coeffInt":42,"coeffSqrt":-6}},"orientation":0},{"tanType":1,"anchor":{"x":{"coeffInt":30,"coeffSqrt":6},"y":{"coeffInt":42,"coeffSqrt":-18}},"orientation":1},{"tanType":2,"anchor":{"x":{"coeffInt":24,"coeffSqrt":-6},"y":{"coeffInt":36,"coeffSqrt":-6}},"orientation":7},{"tanType":2,"anchor":{"x":{"coeffInt":30,"coeffSqrt":6},"y":{"coeffInt":42,"coeffSqrt":-6}},"orientation":2},{"tanType":3,"anchor":{"x":{"coeffInt":36,"coeffSqrt":0},"y":{"coeffInt":48,"coeffSqrt":-6}},"orientation":3},{"tanType":4,"anchor":{"x":{"coeffInt":30,"coeffSqrt":6},"y":{"coeffInt":42,"coeffSqrt":-12}},"orientation":3}]';
var interesting1 = '[{"tanType":0,"anchor":{"x":{"coeffInt":30,"coeffSqrt":0},"y":{"coeffInt":24,"coeffSqrt":0}},"orientation":7},{"tanType":0,"anchor":{"x":{"coeffInt":30,"coeffSqrt":0},"y":{"coeffInt":24,"coeffSqrt":0}},"orientation":5},{"tanType":1,"anchor":{"x":{"coeffInt":30,"coeffSqrt":0},"y":{"coeffInt":48,"coeffSqrt":0}},"orientation":6},{"tanType":2,"anchor":{"x":{"coeffInt":42,"coeffSqrt":0},"y":{"coeffInt":36,"coeffSqrt":0}},"orientation":3},{"tanType":2,"anchor":{"x":{"coeffInt":36,"coeffSqrt":0},"y":{"coeffInt":42,"coeffSqrt":0}},"orientation":7},{"tanType":3,"anchor":{"x":{"coeffInt":36,"coeffSqrt":0},"y":{"coeffInt":30,"coeffSqrt":0}},"orientation":3},{"tanType":5,"anchor":{"x":{"coeffInt":24,"coeffSqrt":0},"y":{"coeffInt":30,"coeffSqrt":0}},"orientation":2}]';
var interesting2 = '[{"tanType":0,"anchor":{"x":{"coeffInt":30,"coeffSqrt":3},"y":{"coeffInt":36,"coeffSqrt":-3}},"orientation":2},{"tanType":0,"anchor":{"x":{"coeffInt":30,"coeffSqrt":3},"y":{"coeffInt":36,"coeffSqrt":9}},"orientation":6},{"tanType":1,"anchor":{"x":{"coeffInt":30,"coeffSqrt":-9},"y":{"coeffInt":36,"coeffSqrt":-9}},"orientation":6},{"tanType":2,"anchor":{"x":{"coeffInt":30,"coeffSqrt":-15},"y":{"coeffInt":36,"coeffSqrt":-3}},"orientation":6},{"tanType":2,"anchor":{"x":{"coeffInt":30,"coeffSqrt":-9},"y":{"coeffInt":36,"coeffSqrt":-9}},"orientation":2},{"tanType":3,"anchor":{"x":{"coeffInt":30,"coeffSqrt":-15},"y":{"coeffInt":36,"coeffSqrt":-15}},"orientation":0},{"tanType":5,"anchor":{"x":{"coeffInt":30,"coeffSqrt":-15},"y":{"coeffInt":36,"coeffSqrt":-3}},"orientation":1}]';
var interesting3 = '[{"tanType":0,"anchor":{"x":{"coeffInt":27,"coeffSqrt":-6},"y":{"coeffInt":27,"coeffSqrt":3}},"orientation":5},{"tanType":0,"anchor":{"x":{"coeffInt":45,"coeffSqrt":-6},"y":{"coeffInt":33,"coeffSqrt":3}},"orientation":5},{"tanType":1,"anchor":{"x":{"coeffInt":45,"coeffSqrt":0},"y":{"coeffInt":21,"coeffSqrt":-3}},"orientation":1},{"tanType":2,"anchor":{"x":{"coeffInt":33,"coeffSqrt":-6},"y":{"coeffInt":21,"coeffSqrt":3}},"orientation":1},{"tanType":2,"anchor":{"x":{"coeffInt":33,"coeffSqrt":-6},"y":{"coeffInt":33,"coeffSqrt":3}},"orientation":5},{"tanType":3,"anchor":{"x":{"coeffInt":39,"coeffSqrt":-6},"y":{"coeffInt":39,"coeffSqrt":3}},"orientation":5},{"tanType":5,"anchor":{"x":{"coeffInt":51,"coeffSqrt":-6},"y":{"coeffInt":15,"coeffSqrt":3}},"orientation":4}]';
var interesting4 = '[{"tanType":0,"anchor":{"x":{"coeffInt":18,"coeffSqrt":-6},"y":{"coeffInt":27,"coeffSqrt":6}},"orientation":6},{"tanType":0,"anchor":{"x":{"coeffInt":30,"coeffSqrt":6},"y":{"coeffInt":39,"coeffSqrt":6}},"orientation":5},{"tanType":1,"anchor":{"x":{"coeffInt":18,"coeffSqrt":6},"y":{"coeffInt":27,"coeffSqrt":6}},"orientation":6},{"tanType":2,"anchor":{"x":{"coeffInt":12,"coeffSqrt":6},"y":{"coeffInt":21,"coeffSqrt":6}},"orientation":7},{"tanType":2,"anchor":{"x":{"coeffInt":30,"coeffSqrt":-6},"y":{"coeffInt":27,"coeffSqrt":-6}},"orientation":7},{"tanType":3,"anchor":{"x":{"coeffInt":18,"coeffSqrt":-6},"y":{"coeffInt":27,"coeffSqrt":-6}},"orientation":7},{"tanType":5,"anchor":{"x":{"coeffInt":42,"coeffSqrt":-6},"y":{"coeffInt":27,"coeffSqrt":0}},"orientation":1}]';
var interesting5 = '[{"tanType":0,"anchor":{"x":{"coeffInt":27,"coeffSqrt":3},"y":{"coeffInt":51,"coeffSqrt":0}},"orientation":5},{"tanType":0,"anchor":{"x":{"coeffInt":21,"coeffSqrt":-3},"y":{"coeffInt":21,"coeffSqrt":0}},"orientation":7},{"tanType":1,"anchor":{"x":{"coeffInt":33,"coeffSqrt":-3},"y":{"coeffInt":33,"coeffSqrt":0}},"orientation":6},{"tanType":2,"anchor":{"x":{"coeffInt":39,"coeffSqrt":3},"y":{"coeffInt":39,"coeffSqrt":0}},"orientation":5},{"tanType":2,"anchor":{"x":{"coeffInt":27,"coeffSqrt":-3},"y":{"coeffInt":27,"coeffSqrt":0}},"orientation":1},{"tanType":3,"anchor":{"x":{"coeffInt":21,"coeffSqrt":-3},"y":{"coeffInt":21,"coeffSqrt":0}},"orientation":1},{"tanType":5,"anchor":{"x":{"coeffInt":45,"coeffSqrt":-9},"y":{"coeffInt":33,"coeffSqrt":-6}},"orientation":1}]';

/* Original outline for the game */
var gameOutline;

var resetPieces = function () {
    var anchorBT1_G = new Point(new IntAdjoinSqrt2(72, -6), new IntAdjoinSqrt2(18.9, -7.5));
    var bigTriangle1_G = new Tan(0, anchorBT1_G, 0);
    var anchorBT2_G = new Point(new IntAdjoinSqrt2(78, 6), new IntAdjoinSqrt2(18.9, 4.5));
    var bigTriangle2_G = new Tan(0, anchorBT2_G, 4);
    var anchorM_G = new Point(new IntAdjoinSqrt2(72, -6), new IntAdjoinSqrt2(29.1, 7.5));
    var mediumTriangle_G = new Tan(1, anchorM_G, 0);
    var anchorST1_G = new Point(new IntAdjoinSqrt2(72, -6), new IntAdjoinSqrt2(26.1, 1.5));
    var smallTriangle1_G = new Tan(2, anchorST1_G, 0);
    var anchorST2_G = new Point(new IntAdjoinSqrt2(75, 0), new IntAdjoinSqrt2(26.1, 7.5));
    var smallTriangle2_G = new Tan(2, anchorST2_G, 4);
    var anchorS_G = new Point(new IntAdjoinSqrt2(78, 6), new IntAdjoinSqrt2(26.1, 7.5));
    var square_G = new Tan(3, anchorS_G, 4);
    var anchorP_G = new Point(new IntAdjoinSqrt2(60, 6), new IntAdjoinSqrt2(41.1, 7.5));
    var parallelogram_G = new Tan(5, anchorP_G, 0);
    gameOutline = [bigTriangle1_G, bigTriangle2_G, mediumTriangle_G, smallTriangle1_G, smallTriangle2_G, square_G, parallelogram_G];
};


function serializePoint(pt) {
  return {
    x: [pt.x.coeffInt, pt.x.coeffSqrt],
    y: [pt.y.coeffInt, pt.y.coeffSqrt],
  };
}

function deserializePoint(coord) {
  return new Point(
    new IntAdjoinSqrt2(coord.x[0], coord.x[1]),
    new IntAdjoinSqrt2(coord.y[0], coord.y[1]),
  );
}

function serializeTan(t) {
  return {
    tanType: t.tanType,
    anchor: serializePoint(t.anchor),
    orientation: t.orientation,
  };
}

function deserializeTan(p) {
  return new Tan(p.tanType, deserializePoint(p.anchor), p.orientation);
}

function centerTargetOutline(tangram) {
  const targetCenter = new Point(new IntAdjoinSqrt2(26, 0), new IntAdjoinSqrt2(30, 0));
  const shift = targetCenter.dup().subtract(tangram.center());
  const shiftedTans = tangram.tans.map((t) => new Tan(t.tanType, t.anchor.dup().add(shift), t.orientation));
  return new Tangram(shiftedTans);
}

export function generateSeededTangram(seed) {
  const index = ((Math.trunc(seed) % TANGRAM_PUZZLES.length) + TANGRAM_PUZZLES.length) % TANGRAM_PUZZLES.length;
  const tans = TANGRAM_PUZZLES[index].map(deserializeTan);
  const centered = centerTargetOutline(new Tangram(tans));
  resetPieces();
  return {
    outline: centered.outline.map((ring) => ring.map(serializePoint)),
    initialPieces: gameOutline.map(serializeTan),
    solutionPieces: centered.tans.map(serializeTan),
  };
}

// Build a curated puzzle bank offline using the source generator. The server
// selects from the resulting bank instead of running this on round start.
export function generateTangramCandidates(seed, count) {
  return withSeededRandom(seed, () => {
    const previous = generating;
    generating = true;
    try {
      const candidates = [];
      for (let i = 0; i < count; i++) {
        const tangram = generateTangramEdges();
        if (!tangram?.outline?.length) continue;
        candidates.push({
          outline: tangram.outline.map((ring) => ring.map(serializePoint)),
          pieces: tangram.tans.map(serializeTan),
        });
      }
      return candidates;
    } finally {
      generating = previous;
    }
  });
}

export function getPiecePolygonPoints(piece) {
  const t = deserializeTan(piece);
  return t.getPoints().map((pt) => ({ x: pt.toFloatX(), y: pt.toFloatY() }));
}

export function getOutlinePolygonPaths(outline) {
  return outline.map((ring) => ring.map((coord) => {
    const pt = deserializePoint(coord);
    return { x: pt.toFloatX(), y: pt.toFloatY() };
  }));
}

export function flipParallelogramPiece(piece) {
  if (piece.tanType !== 4 && piece.tanType !== 5) return piece;
  const t = deserializeTan(piece);
  t.anchor.add(FlipDirections[5 - t.tanType][t.orientation]);
  t.tanType = t.tanType === 4 ? 5 : 4;
  t.orientation = t.orientation === 0 ? 0 : 8 - t.orientation;
  return serializeTan(t);
}

export function snapPieceToNeighborsOrOutline(pieces, outlineCoords, snappedFlags, targetIndex, snapRange = 1.2) {
  const tans = pieces.map(deserializeTan);
  const outline = outlineCoords.map((ring) => ring.map(deserializePoint));
  const snapped = [...snappedFlags];
  const tanPoints = tans[targetIndex].getPoints();
  let snap = false;

  for (let tanId = 0; tanId < 7; tanId++) {
    if (tanId === targetIndex) continue;
    const otherPoints = tans[tanId].getPoints();
    for (let pointsId = 0; pointsId < tanPoints.length; pointsId++) {
      for (let otherPointsId = 0; otherPointsId < otherPoints.length; otherPointsId++) {
        if (closePoint(tanPoints[pointsId], otherPoints[otherPointsId], snapRange)) {
          if (!snapped[tanId]) {
            const direction = otherPoints[otherPointsId].dup().subtract(tanPoints[pointsId]);
            tans[targetIndex].anchor.add(direction);
            snapped[targetIndex] = false;
          } else {
            tans[targetIndex].anchor = otherPointsId === 0
              ? tans[tanId].anchor.dup()
              : tans[tanId].anchor.dup().add(Directions[tans[tanId].tanType][tans[tanId].orientation][otherPointsId - 1]);
            if (pointsId !== 0) {
              tans[targetIndex].anchor.subtract(Directions[tans[targetIndex].tanType][tans[targetIndex].orientation][pointsId - 1]);
            }
            snapped[targetIndex] = true;
          }
          snap = true;
          break;
        }
      }
      if (snap) break;
    }
    if (snap) break;
  }

  if (!snap) {
    for (let pointsId = 0; pointsId < tanPoints.length; pointsId++) {
      for (let outlineId = 0; outlineId < outline.length; outlineId++) {
        for (let outPtId = 0; outPtId < outline[outlineId].length; outPtId++) {
          if (closePoint(tanPoints[pointsId], outline[outlineId][outPtId], snapRange)) {
            tans[targetIndex].anchor = outline[outlineId][outPtId].dup();
            if (pointsId !== 0) {
              tans[targetIndex].anchor.subtract(Directions[tans[targetIndex].tanType][tans[targetIndex].orientation][pointsId - 1]);
            }
            snap = true;
            snapped[targetIndex] = true;
            break;
          }
        }
        if (snap) break;
      }
      if (snap) break;
    }
  }

  if (!snap) {
    snapped[targetIndex] = false;
  }

  return {
    piece: serializeTan(tans[targetIndex]),
    snapped: snapped[targetIndex],
  };
}

export function verifyTangramSolved(pieces, targetOutlineCoords) {
  if (!Array.isArray(pieces) || pieces.length !== 7) return false;
  try {
    const tans = pieces.map(deserializeTan);
    const tangramFromPieces = new Tangram(tans);
    const targetOutline = targetOutlineCoords.map((ring) => ring.map(deserializePoint));
    if (!tangramFromPieces.outline || targetOutline.length !== tangramFromPieces.outline.length) {
      return false;
    }
    for (let outlineId = 0; outlineId < targetOutline.length; outlineId++) {
      if (!arrayEq(targetOutline[outlineId], tangramFromPieces.outline[outlineId], comparePoints)) {
        return false;
      }
    }
    const tanSegments = computeSegments(getAllPoints(tans), tans);
    for (let segmentId = 0; segmentId < tanSegments.length; segmentId++) {
      for (let otherId = segmentId + 1; otherId < tanSegments.length; otherId++) {
        if (tanSegments[segmentId].intersects(tanSegments[otherId])) {
          return false;
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}
