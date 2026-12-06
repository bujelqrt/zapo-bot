'use strict';

import crypto from 'node:crypto';

const FIREBASE_API_KEY          = 'AIzaSyDtG1AU22ErnQD60AzBAcaknySiz9_CEq0';
const IDENTITY_TOOLKIT_BASE_URL = 'https://www.googleapis.com/identitytoolkit/v3/relyingparty';
const SECURE_TOKEN_BASE_URL     = 'https://securetoken.googleapis.com/v1/token';
const VERIFY_PURCHASE_URL       = 'https://us-central1-alight-creative.cloudfunctions.net/verifyPurchase';

const ANDROID_PACKAGE_NAME      = 'com.alightcreative.motion';
const ANDROID_CERT_FINGERPRINT  = 'ECA6BF91B8715A6F810ED0BBFC65B6CD578F52A8';
const CONTINUE_URL              = 'https://alightcreative.com?ui_sid=0366624874&ui_sd=0';
const MINIMUM_VERSION           = '585';
const PRODUCT_ID                = 'am.full.sub.annual.19q4';
const PURCHASE_TOKEN            = 'mmgaobamlahbbeccfplmbkbb.AO-J1OzqG0or_GJJIx-ms8GrTm-jaglCRfhQSRPUZKpl2YspYS-oN7_94uv8RC5vQbvd_Ios2pPDStZ2n7F0hLE3FiOU7HS3R6Fquulv5xLXFECSv4ctElw';
const FIREBASE_INSTANCE_ID      = 'cSDnCyp3T-uwp07z3tL86T:APA91bFkmvvsHw5nnqa1SBFci-99DRsKClLiETdRrVcJjS5yBx1v_FbCb1d8WhBuea_zmwnYBktyTIzcRhN4b6uNOUur9wPc0gKXmJDoZic0LhNq5V2s0xI';

const firebaseRequestHeaders = {
  'content-type'     : 'application/json',
  'x-android-package': ANDROID_PACKAGE_NAME,
  'x-android-cert'   : ANDROID_CERT_FINGERPRINT,
  'user-agent'       : 'dalvik/2.1.0 (linux; u; android 15; 23127pn0cc build/bp1a.250505.005)',
};

const purchaseRequestHeaders = {
  'content-type'   : 'application/json; charset=utf-8',
  'user-agent'     : 'okhttp/3.12.1',
  'accept-encoding': 'gzip',
};

function generateRandomIP() {
  return [
    crypto.randomInt(1, 255),
    crypto.randomInt(0, 255),
    crypto.randomInt(0, 255),
    crypto.randomInt(1, 255),
  ].join('.');
}

function appendSpoofedIPHeaders(headers) {
  return {
    ...headers,
    'x-forwarded-for'    : generateRandomIP(),
    'x-real-ip'          : generateRandomIP(),
    'client-ip'          : generateRandomIP(),
    'x-client-ip'        : generateRandomIP(),
    'x-originating-ip'   : generateRandomIP(),
    'x-cluster-client-ip': generateRandomIP(),
  };
}

async function postRequest(url, body, headers) {
  const payload = JSON.stringify(body);
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...headers, 'content-length': Buffer.byteLength(payload) },
    body: payload,
  });
  const rawBody = await res.text();
  let data;
  try { data = JSON.parse(rawBody); } catch { data = rawBody; }
  return { status: res.status, data };
}

export async function sendMagicLink(email) {
  const createAuthUriBody = {
    identifier  : email,
    continueUri : 'http://localhost',
  };

  const sendOobCodeBody = {
    requestType          : 6,
    email,
    androidInstallApp    : true,
    canHandleCodeInApp   : true,
    continueUrl          : CONTINUE_URL,
    iosBundleId          : ANDROID_PACKAGE_NAME,
    androidPackageName   : ANDROID_PACKAGE_NAME,
    androidMinimumVersion: MINIMUM_VERSION,
    clientType           : 'CLIENT_TYPE_ANDROID',
  };

  try {
    await postRequest(
      `${IDENTITY_TOOLKIT_BASE_URL}/createAuthUri?key=${FIREBASE_API_KEY}`,
      createAuthUriBody,
      appendSpoofedIPHeaders(firebaseRequestHeaders)
    );

    const sendOobResponse = await postRequest(
      `${IDENTITY_TOOLKIT_BASE_URL}/getOobConfirmationCode?key=${FIREBASE_API_KEY}`,
      sendOobCodeBody,
      appendSpoofedIPHeaders(firebaseRequestHeaders)
    );

    if (sendOobResponse.status === 200) return { ok: true };

    return {
      ok    : false,
      reason: sendOobResponse.data?.error?.message || JSON.stringify(sendOobResponse.data),
    };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

export function extractOobCode(rawInput) {
  if (!rawInput) return null;

  let decoded = String(rawInput).replace(/&amp;/g, '&');
  try { decoded = decodeURIComponent(decoded); } catch {}

  const match = decoded.match(/oobCode=([a-zA-Z0-9_\-]+)/i);
  if (match) return match[1];

  return String(rawInput).trim() || null;
}

export async function signInWithEmailLink(email, oobCode) {
  try {
    const response = await postRequest(
      `${IDENTITY_TOOLKIT_BASE_URL}/emailLinkSignin?key=${FIREBASE_API_KEY}`,
      { email, oobCode, clientType: 'CLIENT_TYPE_ANDROID' },
      appendSpoofedIPHeaders(firebaseRequestHeaders)
    );

    if (response.status === 200 && response.data?.idToken) {
      return { ok: true, idToken: response.data.idToken };
    }

    return {
      ok    : false,
      reason: response.data?.error?.message || JSON.stringify(response.data),
    };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

export async function activatePremium(idToken) {
  const orderId = 'buzzle-' + crypto.randomBytes(3).toString('hex');

  const requestBody = {
    data: {
      productId: PRODUCT_ID,
      token    : PURCHASE_TOKEN,
      skuType  : 'subs',
      orderId,
    },
  };

  const headers = {
    ...purchaseRequestHeaders,
    authorization              : 'Bearer ' + idToken,
    'firebase-instance-id-token': FIREBASE_INSTANCE_ID,
  };

  try {
    const response = await postRequest(
      VERIFY_PURCHASE_URL,
      requestBody,
      appendSpoofedIPHeaders(headers)
    );

    if (response.status === 200) return { ok: true, orderId };

    return {
      ok    : false,
      reason: response.data?.error?.message || JSON.stringify(response.data),
    };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

export { PRODUCT_ID };
