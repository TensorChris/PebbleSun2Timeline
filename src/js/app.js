var timeline = require('timeline');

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
    timeline.insertUserPin(sunrisePin, function(responseText) {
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
    timeline.insertUserPin(sunsetPin, function(responseText) {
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
 * Fetch weather data from OpenWeatherMap API
 */
function fetchWeatherData(latitude, longitude) {
  console.log('Fetching weather data for lat=' + latitude + ', lon=' + longitude);
  sendStatusToWatch('Fetching weather...');

  // Use daily forecast API which includes sunrise/sunset
  var url = 'https://api.openweathermap.org/data/2.5/forecast/daily?' +
            'lat=' + latitude +
            '&lon=' + longitude +
            '&cnt=' + DAYS_TO_CREATE +
            '&units=metric' +
            '&appid=' + OPENWEATHERMAP_API_KEY;

  console.log('Weather API URL: ' + url);

  var xhr = new XMLHttpRequest();
  xhr.open('GET', url, true);

  xhr.onload = function() {
    if (xhr.status === 200) {
      console.log('Weather data received successfully');
      statusInfo.weather = 'complete';
      sendStatusToWatch('Weather OK');
      var response = JSON.parse(xhr.responseText);
      createSunPins(response);
    } else {
      console.log('Error fetching weather data: ' + xhr.status);
      console.log('Response: ' + xhr.responseText);
      statusInfo.weather = 'failed';
      statusInfo.errors.push('Weather API error: ' + xhr.status);
      sendStatusToWatch('Weather Error: ' + xhr.status);
    }
  };

  xhr.onerror = function() {
    console.log('Network error fetching weather data');
    statusInfo.weather = 'failed';
    statusInfo.errors.push('Network error');
    sendStatusToWatch('Network Error');
  };

  xhr.send();
}

/**
 * Success callback for geolocation
 */
function locationSuccess(pos) {
  console.log('Location acquired: lat=' + pos.coords.latitude + ', lon=' + pos.coords.longitude);
  statusInfo.location = 'complete';
  sendStatusToWatch('Location OK');
  fetchWeatherData(pos.coords.latitude, pos.coords.longitude);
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
  fetchWeatherData(52.5200, 13.4050);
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

  // Test timeline token availability
  console.log('Testing timeline token...');
  Pebble.getTimelineToken(
    function(token) {
      console.log('Timeline token obtained: ' + token.substr(0, 10) + '...');
      sendStatusToWatch('Timeline OK');

      // Get current location
      var locationOptions = {
        timeout: 15000,
        maximumAge: 60000
      };

      console.log('Requesting location...');
      sendStatusToWatch('Getting location...');
      navigator.geolocation.getCurrentPosition(
        locationSuccess,
        locationError,
        locationOptions
      );
    },
    function(error) {
      console.log('ERROR: Could not get timeline token: ' + error);
      console.log('This usually means:');
      console.log('1. App is not uploaded to Developer Portal');
      console.log('2. Timeline is not enabled in Portal');
      console.log('3. User is not whitelisted (if whitelist enabled)');
      sendStatusToWatch('Timeline ERROR! See logs');
      statusInfo.errors.push('Timeline token error: ' + error);
    }
  );
});

console.log('App.js loaded');
