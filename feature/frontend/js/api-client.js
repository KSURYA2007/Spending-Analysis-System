/**
 * SpendWise — authenticated backend API client
 * Classic IIFE module attached to window.SW.api
 */
(function (root) {
  'use strict';

  var SW = (root.SW = root.SW || {});
  var TOKEN_KEY = 'spendwise_access_token_v1';
  var REFRESH_TOKEN_KEY = 'spendwise_refresh_token_v1';
  var baseUrl = String(root.SPENDWISE_API_URL || 'http://127.0.0.1:3000/api').replace(/\/+$/, '');

  function getToken() {
    try {
      return root.sessionStorage ? root.sessionStorage.getItem(TOKEN_KEY) : null;
    } catch (e) {
      return null;
    }
  }

  function setToken(token) {
    try {
      if (!root.sessionStorage) return;
      if (token && typeof token === 'object') {
        root.sessionStorage.setItem(TOKEN_KEY, token.accessToken);
        root.sessionStorage.setItem(REFRESH_TOKEN_KEY, token.refreshToken);
      } else if (token) {
        root.sessionStorage.setItem(TOKEN_KEY, token);
      } else {
        root.sessionStorage.removeItem(TOKEN_KEY);
        root.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    } catch (e) {
      throw new Error('Browser session storage is unavailable. Please enable it and try again.');
    }
  }

  function getRefreshToken() {
    try {
      return root.sessionStorage ? root.sessionStorage.getItem(REFRESH_TOKEN_KEY) : null;
    } catch (e) {
      return null;
    }
  }

  async function send(path, config, includeToken) {
    var headers = Object.assign({ Accept: 'application/json' }, config.headers || {});
    var token = includeToken ? getToken() : null;
    if (token) headers.Authorization = 'Bearer ' + token;
    if (config.body !== undefined) headers['Content-Type'] = 'application/json';

    var response;
    try {
      response = await fetch(baseUrl + path, Object.assign({}, config, {
        headers: headers,
        body: config.body === undefined ? undefined : JSON.stringify(config.body)
      }));
    } catch (error) {
      throw new Error('Cannot reach the SpendWise backend. Start it and try again.');
    }

    var payload = null;
    if (response.status !== 204) {
      try {
        payload = await response.json();
      } catch (error) {
        throw new Error('The SpendWise backend returned an invalid response.');
      }
    }
    return { response: response, payload: payload };
  }

  function throwResponseError(response, payload) {
    var apiError = new Error(payload && payload.error ? payload.error : 'The request could not be completed.');
    apiError.status = response.status;
    throw apiError;
  }

  async function request(path, options, didRefresh) {
    var config = options || {};
    var result = await send(path, config, true);
    if (
      result.response.status === 401 &&
      !didRefresh &&
      getToken() &&
      getRefreshToken() &&
      path !== '/auth/login' &&
      path !== '/auth/register' &&
      path !== '/auth/refresh' &&
      path !== '/auth/logout'
    ) {
      try {
        var refresh = await send('/auth/refresh', {
          method: 'POST',
          body: { refreshToken: getRefreshToken() }
        }, false);
        if (!refresh.response.ok || !refresh.payload.accessToken || !refresh.payload.refreshToken) {
          throwResponseError(refresh.response, refresh.payload);
        }
        setToken({ accessToken: refresh.payload.accessToken, refreshToken: refresh.payload.refreshToken });
      } catch (error) {
        setToken(null);
        var expired = new Error('Your session expired. Please log in again.');
        expired.status = 401;
        throw expired;
      }
      result = await send(path, config, true);
    }
    if (!result.response.ok) {
      throwResponseError(result.response, result.payload);
    }
    return result.payload;
  }

  SW.api = {
    baseUrl: baseUrl,
    getToken: getToken,
    getRefreshToken: getRefreshToken,
    setToken: setToken,
    request: request
  };
})(typeof window !== 'undefined' ? window : globalThis);
