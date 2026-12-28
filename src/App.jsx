import { useState, useEffect, useCallback, useMemo } from 'react';
import './App.css';

// Helper function to translate Open-Meteo's numeric weather codes into text
const getWeatherDescription = (code) => {
  const weatherCodes = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    71: 'Slight snow fall',
    73: 'Moderate snow fall',
    75: 'Heavy snow fall',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  };
  return weatherCodes[code] || 'Unknown weather';
};

export default function App() {
  const [searchInput, setSearchInput] = useState('');
  const [submittedCity, setSubmittedCity] = useState('');
  const [rawWeatherData, setRawWeatherData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Memoizes the fetch function so it isn't recreated on every render
  const fetchWeather = useCallback(async (city) => {
    if (!city) return;
    
    setLoading(true);
    setError(null);
    setRawWeatherData(null);

    try {
      // Geocode the city name to get Latitude and Longitude using Open-Meteo Geocoding
      const geoResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1&language=en&format=json`
      );
      
      if (!geoResponse.ok) throw new Error('Network issue while searching for the city.');
      
      const geoData = await geoResponse.json();
      
      if (!geoData.results || geoData.results.length === 0) {
        throw new Error('City not found. Please check the spelling and try again.');
      }

      const location = geoData.results[0];

      // Fetch the weather using the retrieved coordinates
      const weatherResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=auto`
      );

      if (!weatherResponse.ok) throw new Error('Failed to fetch weather data. Please try again later.');

      const weatherData = await weatherResponse.json();
      
      if (!weatherData.current || !weatherData.daily) {
        throw new Error('Received incomplete data from the weather service.');
      }
      
      // Combine the city name from the geocoder with the weather data
      setRawWeatherData({
        cityName: location.name,
        country: location.country,
        ...weatherData
      });

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []); // No dependencies needed here since we don't rely on an API_KEY

  // Triggers the fetch function whenever the user submits a new city
  useEffect(() => {
    if (submittedCity) {
      fetchWeather(submittedCity);
    }
  }, [submittedCity, fetchWeather]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setSubmittedCity(searchInput.trim());
    }
  };

  // Optimizes performance by only recalculating this object if rawWeatherData changes
  const weatherInfo = useMemo(() => {
    if (!rawWeatherData) return null;

    return {
      // Append country code to distinguish cities with the same name (e.g., Paris, US vs Paris, FR)
      city: `${rawWeatherData.cityName}${rawWeatherData.country ? `, ${rawWeatherData.country}` : ''}`,
      temp: Math.round(rawWeatherData.current.temperature_2m),
      description: getWeatherDescription(rawWeatherData.current.weather_code),
      // Open-Meteo returns daily max/min as arrays; index [0] is today
      minTemp: Math.round(rawWeatherData.daily.temperature_2m_min[0]),
      maxTemp: Math.round(rawWeatherData.daily.temperature_2m_max[0]),
      humidity: rawWeatherData.current.relative_humidity_2m,
      // Open-Meteo returns wind speed in km/h by default; you can leave as is or convert to m/s
      windSpeed: rawWeatherData.current.wind_speed_10m
    };
  }, [rawWeatherData]);

  return (
    <div className="container">
      <div className="card">
        <h2 className="title">ForecastInsights Weather</h2>
        
        <form onSubmit={handleSubmit} className="search-form">
          <input
            type="text"
            className="search-input"
            placeholder="Enter city name (e.g., London, Tokyo)"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <button type="submit" className="search-button">
            Search
          </button>
        </form>

        {/* Loading State */}
        {loading && <p className="loading-text">Fetching weather data...</p>}

        {/* Error State */}
        {error && <div className="error-box">{error}</div>}

        {/* Weather Data Display */}
        {weatherInfo && !loading && !error && (
          <div className="weather-display">
            <h3 className="city-name">{weatherInfo.city}</h3>
            
            <div className="main-weather">
              <span className="temperature">{weatherInfo.temp}°C</span>
              <span className="description">{weatherInfo.description}</span>
            </div>

            <div className="weather-details">
              <div className="detail-item">
                <span className="detail-label">Min/Max</span>
                <span className="detail-value">{weatherInfo.minTemp}° / {weatherInfo.maxTemp}°</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Humidity</span>
                <span className="detail-value">{weatherInfo.humidity}%</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Wind Speed</span>
                <span className="detail-value">{weatherInfo.windSpeed} km/h</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}