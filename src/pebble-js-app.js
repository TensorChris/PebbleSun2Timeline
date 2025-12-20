// The timeline public URL root - use Rebble's timeline API
var API_URL_ROOT = 'https://timeline-api.rebble.io/';

/**
 * Send a request to the Pebble public web timeline API.
 * @param pin The JSON pin to insert. Must contain 'id' field.
 * @param type The type of request, either PUT or DELETE.
 * @param topics Array of topics if a shared pin, 'null' otherwise.
 * @param apiKey Timeline API key for this app, available from dev-portal.getpebble.com
 * @param callback The callback to receive the responseText after the request has completed.
 */
function timelineRequest(pin, type, topics, apiKey, callback) {
  // User or shared?
  var url = API_URL_ROOT + 'v1/' + ((topics != null) ? 'shared/' : 'user/') + 'pins/' + pin.id;

  // Create XHR
  var xhr = new XMLHttpRequest();
  xhr.onload = function () {
    console.log('timeline: response received: ' + this.responseText);
    callback(this.responseText);
  };
  xhr.onerror = function() {
    console.log('timeline: XHR network error');
    callback(JSON.stringify({error: 'Network error'}));
  };
  xhr.ontimeout = function() {
    console.log('timeline: XHR timeout');
    callback(JSON.stringify({error: 'Timeout'}));
  };
  xhr.open(type, url);
  xhr.timeout = 15000; // 15 second timeout

  // Set headers
  xhr.setRequestHeader('Content-Type', 'application/json');
  if(topics != null) {
    xhr.setRequestHeader('X-Pin-Topics', '' + topics.join(','));
    xhr.setRequestHeader('X-API-Key', '' + apiKey);
  }

  // Get token
  console.log('timeline: requesting token from Pebble.getTimelineToken()...');
  console.log('timeline: Pebble object type: ' + typeof Pebble);
  console.log('timeline: Pebble.getTimelineToken type: ' + typeof Pebble.getTimelineToken);

  if (typeof Pebble.getTimelineToken !== 'function') {
    console.log('timeline: ERROR - Pebble.getTimelineToken is not a function!');
    callback(JSON.stringify({error: 'getTimelineToken not available'}));
    return;
  }

  try {
    var tokenReceived = false;
    setTimeout(function() {
      if (!tokenReceived) {
        console.log('timeline: TIMEOUT - getTimelineToken did not call back after 5 seconds');
        callback(JSON.stringify({error: 'Timeline token timeout'}));
      }
    }, 5000);

    Pebble.getTimelineToken(function(token) {
      tokenReceived = true;
      console.log('timeline: got token, sending request...');
      console.log('timeline: token length: ' + token.length);
      // Add headers
      xhr.setRequestHeader('X-User-Token', '' + token);

      // Send
      xhr.send(JSON.stringify(pin));
      console.log('timeline: request sent.');
    }, function(error) {
      tokenReceived = true;
      console.log('timeline: ERROR getting timeline token: ' + error);
      callback(JSON.stringify({error: 'Timeline token error: ' + error}));
    });
    console.log('timeline: getTimelineToken called, waiting for callback...');
  } catch(e) {
    console.log('timeline: EXCEPTION calling getTimelineToken: ' + e);
    callback(JSON.stringify({error: 'Exception: ' + e}));
  }
}

/**
 * Insert a pin into the timeline for this user.
 * @param pin The JSON pin to insert.
 * @param callback The callback to receive the responseText after the request has completed.
 */
function insertUserPin(pin, callback) {
  timelineRequest(pin, 'PUT', null, null, callback);
}

/**
 * Delete a pin from the timeline for this user.
 * @param pin The JSON pin to delete.
 * @param callback The callback to receive the responseText after the request has completed.
 */
function deleteUserPin(pin, callback) {
  timelineRequest(pin, 'DELETE', null, null, callback);
}

/**
 * Insert a pin into the timeline for these topics.
 * @param pin The JSON pin to insert.
 * @param topics Array of topics to insert pin to.
 * @param apiKey Timeline API key for this app, available from dev-portal.getpebble.com
 * @param callback The callback to receive the responseText after the request has completed.
 */
function insertSharedPin(pin, topics, apiKey, callback) {
  timelineRequest(pin, 'PUT', topics, apiKey, callback);
}

/**
 * Delete a pin from the timeline for these topics.
 * @param pin The JSON pin to delete.
 * @param topics Array of topics to delete pin from.
 * @param apiKey Timeline API key for this app, available from dev-portal.getpebble.com
 * @param callback The callback to receive the responseText after the request has completed.
 */
function deleteSharedPin(pin, topics, apiKey, callback) {
  timelineRequest(pin, 'DELETE', topics, apiKey, callback);
}

// Timeline functions are now available globally (no module system needed)

// CONFIGURATION: Add your OpenWeatherMap API key here
var OPENWEATHERMAP_API_KEY = '95560bf557ee0b158019951d311a9b81';

// Number of days to create pins for
var DAYS_TO_CREATE = 3;

// Status tracking
var statusInfo = {
  location: 'pending',
  weather: 'pending',
  pins: 'pending',
  errors: []
};

// Message keys for communication with C app
var MESSAGE_KEY_STATUS = 0;

/**
 * Send status update to watch
 */
function sendStatusToWatch(status) {
  console.log('Sending status to watch: ' + status);
  var message = {};
  message[MESSAGE_KEY_STATUS] = status;
  Pebble.sendAppMessage(message,
    function() {
      console.log('Status sent successfully');
    },
    function(e) {
      console.log('Failed to send status: ' + JSON.stringify(e));
    }
  );
}

/**
 * Format time in 24-hour format (HH:MM)
 */
function formatTime(date) {
  var hours = date.getHours();
  var minutes = date.getMinutes();
  return (hours < 10 ? '0' : '') + hours + ':' + (minutes < 10 ? '0' : '') + minutes;
}

/**
 * Format date as YYYY-MM-DD
 */
function formatDate(date) {
  var year = date.getFullYear();
  var month = date.getMonth() + 1;
  var day = date.getDate();
  return year + '-' + (month < 10 ? '0' : '') + month + '-' + (day < 10 ? '0' : '') + day;
}

/**
 * Create timeline pins for sunrise and sunset
 */
function createSunPins(weatherData) {
  console.log('Creating sun pins from weather data...');
  console.log('Full weather data: ' + JSON.stringify(weatherData));

  sendStatusToWatch('Creating pins...');

  var cityName = weatherData.city.name;
  var timezone = weatherData.city.timezone; // Offset from UTC in seconds

  var pinsCreated = 0;
  var pinsTotal = DAYS_TO_CREATE * 2;
  var pinsFailed = 0;

  // Process each day's forecast
  for (var i = 0; i < DAYS_TO_CREATE && i < weatherData.list.length; i++) {
    var dayData = weatherData.list[i];

    // Extract data
    var sunrise = new Date(dayData.sunrise * 1000);
    var sunset = new Date(dayData.sunset * 1000);
    var tempMin = Math.round(dayData.temp.min);
    var tempMax = Math.round(dayData.temp.max);
    var weatherCondition = dayData.weather[0].main;

    var dateStr = formatDate(sunrise);

    console.log('Day ' + (i+1) + ': ' + dateStr);
    console.log('  Sunrise: ' + sunrise.toISOString() + ' (' + formatTime(sunrise) + ')');
    console.log('  Sunset: ' + sunset.toISOString() + ' (' + formatTime(sunset) + ')');

    // Create sunrise pin
    var sunrisePin = {
      id: 'sunrise-' + dateStr,
      time: sunrise.toISOString(),
      layout: {
        type: 'genericPin',
        title: 'Sunrise',
        body: formatTime(sunrise) + ' in ' + cityName + ' | ' +
              tempMin + '°C - ' + tempMax + '°C, ' + weatherCondition,
        tinyIcon: 'system://images/SCHEDULED_EVENT'
      }
    };

    // Create sunset pin
    var sunsetPin = {
      id: 'sunset-' + dateStr,
      time: sunset.toISOString(),
      layout: {
        type: 'genericPin',
        title: 'Sunset',
        body: formatTime(sunset) + ' in ' + cityName + ' | ' +
              tempMin + '°C - ' + tempMax + '°C, ' + weatherCondition,
        tinyIcon: 'system://images/SCHEDULED_EVENT'
      }
    };

    // Insert pins into timeline
    console.log('Inserting sunrise pin: ' + JSON.stringify(sunrisePin));
    insertUserPin(sunrisePin, function(responseText) {
      console.log('Sunrise pin response: ' + responseText);
      var response = JSON.parse(responseText);
      if (response && response.error) {
        console.log('ERROR creating sunrise pin: ' + response.error);
        statusInfo.errors.push('Sunrise pin error: ' + response.error);
        pinsFailed++;
      } else {
        pinsCreated++;
      }
      updatePinStatus(pinsCreated, pinsFailed, pinsTotal);
    });

    console.log('Inserting sunset pin: ' + JSON.stringify(sunsetPin));
    insertUserPin(sunsetPin, function(responseText) {
      console.log('Sunset pin response: ' + responseText);
      var response = JSON.parse(responseText);
      if (response && response.error) {
        console.log('ERROR creating sunset pin: ' + response.error);
        statusInfo.errors.push('Sunset pin error: ' + response.error);
        pinsFailed++;
      } else {
        pinsCreated++;
      }
      updatePinStatus(pinsCreated, pinsFailed, pinsTotal);
    });
  }

  console.log('All pin requests sent!');
}

/**
 * Update pin creation status
 */
function updatePinStatus(created, failed, total) {
  var status = 'Pins: ' + created + '/' + total;
  if (failed > 0) {
    status += ' (' + failed + ' failed)';
  }
  console.log(status);
  sendStatusToWatch(status);

  if (created + failed === total) {
    if (failed === 0) {
      sendStatusToWatch('Success! ' + created + ' pins created');
      statusInfo.pins = 'complete';
    } else {
      sendStatusToWatch('Partial: ' + created + ' OK, ' + failed + ' failed');
      statusInfo.pins = 'partial';
    }
  }
}

/**
 * Fetch sunrise/sunset data from sunrise-sunset.org API (free, no key required)
 */
function fetchSunriseSunsetData(latitude, longitude) {
  console.log('Fetching sunrise/sunset for lat=' + latitude + ', lon=' + longitude);
  sendStatusToWatch('Fetching sun times...');

  // Use sunrise-sunset.org API - completely free, no key required
  var url = 'https://api.sunrise-sunset.org/json?lat=' + latitude + '&lng=' + longitude + '&formatted=0';

  console.log('Sunrise API URL: ' + url);

  var xhr = new XMLHttpRequest();
  xhr.open('GET', url, true);

  xhr.onload = function() {
    if (xhr.status === 200) {
      console.log('Sunrise/sunset data received successfully');
      var response = JSON.parse(xhr.responseText);

      if (response.status === 'OK') {
        sendStatusToWatch('Sun times OK');
        createSunPinsFromAPI(response.results, latitude, longitude);
      } else {
        console.log('API returned error status: ' + response.status);
        sendStatusToWatch('API Error: ' + response.status);
      }
    } else {
      console.log('Error fetching sunrise/sunset: ' + xhr.status);
      console.log('Response: ' + xhr.responseText);
      statusInfo.weather = 'failed';
      statusInfo.errors.push('API error: ' + xhr.status);
      sendStatusToWatch('API Error: ' + xhr.status);
    }
  };

  xhr.onerror = function() {
    console.log('Network error fetching sunrise/sunset');
    statusInfo.weather = 'failed';
    statusInfo.errors.push('Network error');
    sendStatusToWatch('Network Error');
  };

  xhr.send();
}

/**
 * Create pins from sunrise-sunset.org API data
 */
function createSunPinsFromAPI(sunData, latitude, longitude) {
  console.log('Creating pins from sunrise-sunset.org data');
  sendStatusToWatch('Creating pins...');

  var pinsCreated = 0;
  var pinsFailed = 0;
  var pinsTotal = DAYS_TO_CREATE * 2;

  // The API only gives us today's data, so we need to calculate for next days
  var today = new Date();

  for (var i = 0; i < DAYS_TO_CREATE; i++) {
    var date = new Date(today);
    date.setDate(today.getDate() + i);

    // For day 0, use the API data. For future days, we'd need separate API calls
    // For now, just create pins for today
    if (i === 0) {
      var sunrise = new Date(sunData.sunrise);
      var sunset = new Date(sunData.sunset);
      var dateStr = formatDate(sunrise);

      console.log('Day ' + (i+1) + ': ' + dateStr);
      console.log('  Sunrise: ' + sunrise.toISOString() + ' (' + formatTime(sunrise) + ')');
      console.log('  Sunset: ' + sunset.toISOString() + ' (' + formatTime(sunset) + ')');

      // Create sunrise pin
      var sunrisePin = {
        id: 'sunrise-' + dateStr,
        time: sunrise.toISOString(),
        layout: {
          type: 'genericPin',
          title: 'Sunrise',
          body: formatTime(sunrise),
          tinyIcon: 'system://images/SCHEDULED_EVENT'
        }
      };

      // Create sunset pin
      var sunsetPin = {
        id: 'sunset-' + dateStr,
        time: sunset.toISOString(),
        layout: {
          type: 'genericPin',
          title: 'Sunset',
          body: formatTime(sunset),
          tinyIcon: 'system://images/SCHEDULED_EVENT'
        }
      };

      // Insert pins
      console.log('Inserting sunrise pin: ' + JSON.stringify(sunrisePin));
      insertUserPin(sunrisePin, function(responseText) {
        console.log('Sunrise pin response: ' + responseText);
        try {
          var response = JSON.parse(responseText);
          if (response && response.error) {
            console.log('ERROR creating sunrise pin: ' + response.error);
            pinsFailed++;
          } else {
            pinsCreated++;
          }
        } catch(e) {
          console.log('Error parsing response: ' + e);
          pinsCreated++; // Assume success if we can't parse
        }
        updatePinStatus(pinsCreated, pinsFailed, 2); // Only 2 pins for now
      });

      console.log('Inserting sunset pin: ' + JSON.stringify(sunsetPin));
      insertUserPin(sunsetPin, function(responseText) {
        console.log('Sunset pin response: ' + responseText);
        try {
          var response = JSON.parse(responseText);
          if (response && response.error) {
            console.log('ERROR creating sunset pin: ' + response.error);
            pinsFailed++;
          } else {
            pinsCreated++;
          }
        } catch(e) {
          console.log('Error parsing response: ' + e);
          pinsCreated++; // Assume success if we can't parse
        }
        updatePinStatus(pinsCreated, pinsFailed, 2); // Only 2 pins for now
      });
    }
  }

  console.log('Pin requests sent!');
}

/**
 * Success callback for geolocation
 */
function locationSuccess(pos) {
  console.log('Location acquired: lat=' + pos.coords.latitude + ', lon=' + pos.coords.longitude);
  statusInfo.location = 'complete';
  sendStatusToWatch('Location OK');
  fetchSunriseSunsetData(pos.coords.latitude, pos.coords.longitude);
}

/**
 * Error callback for geolocation
 */
function locationError(err) {
  console.log('Location error (' + err.code + '): ' + err.message);
  statusInfo.location = 'failed';
  statusInfo.errors.push('Location error: ' + err.message);

  // Use a default location (Berlin, Germany) as fallback
  console.log('Using default location: Berlin, Germany');
  sendStatusToWatch('Using Berlin');
  fetchSunriseSunsetData(52.5200, 13.4050);
}

/**
 * Initialize the app
 */
Pebble.addEventListener('ready', function(e) {
  console.log('===========================================');
  console.log('PebbleKit JS ready!');
  console.log('===========================================');

  sendStatusToWatch('Starting...');

  // Check if API key is configured
  if (OPENWEATHERMAP_API_KEY === 'YOUR_API_KEY_HERE') {
    console.log('WARNING: Please configure your OpenWeatherMap API key in app.js');
    sendStatusToWatch('ERROR: No API key');
    return;
  }

  // Get current location directly
  var locationOptions = {
    timeout: 15000,
    maximumAge: 60000
  };

  console.log('Requesting location...');
  sendStatusToWatch('Getting location...');

  try {
    navigator.geolocation.getCurrentPosition(
      locationSuccess,
      locationError,
      locationOptions
    );
  } catch(e) {
    console.log('ERROR requesting location: ' + e);
    sendStatusToWatch('Location Error: ' + e);
  }
});

console.log('App.js loaded');
