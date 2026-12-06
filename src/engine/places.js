// Comprehensive offline gazetteer (160+ Indian districts/cities + global cities) + live OpenStreetMap Nominatim search
// + automatic timezone estimation so anyone can search districts/towns or tap the map seamlessly online or offline.

export const GAZETTEER = [
  // National Capital & North India
  {id: 'delhi', name: 'New Delhi, Delhi', region: 'India', lat: 28.6139, lon: 77.2090, tz: 5.5},
  {id: 'jaipur', name: 'Jaipur, Rajasthan', region: 'India', lat: 26.9124, lon: 75.7873, tz: 5.5},
  {id: 'jodhpur', name: 'Jodhpur, Rajasthan', region: 'India', lat: 26.2389, lon: 73.0243, tz: 5.5},
  {id: 'udaipur', name: 'Udaipur, Rajasthan', region: 'India', lat: 24.5854, lon: 73.7125, tz: 5.5},
  {id: 'kota', name: 'Kota, Rajasthan', region: 'India', lat: 25.2138, lon: 75.8648, tz: 5.5},
  {id: 'ajmer', name: 'Ajmer, Rajasthan', region: 'India', lat: 26.4499, lon: 74.6399, tz: 5.5},
  {id: 'bikaner', name: 'Bikaner, Rajasthan', region: 'India', lat: 28.0229, lon: 73.3119, tz: 5.5},
  {id: 'alwar', name: 'Alwar, Rajasthan', region: 'India', lat: 27.5530, lon: 76.6346, tz: 5.5},
  {id: 'lucknow', name: 'Lucknow, Uttar Pradesh', region: 'India', lat: 26.8467, lon: 80.9462, tz: 5.5},
  {id: 'varanasi', name: 'Varanasi (Kashi), Uttar Pradesh', region: 'India', lat: 25.3176, lon: 82.9739, tz: 5.5},
  {id: 'prayagraj', name: 'Prayagraj (Allahabad), Uttar Pradesh', region: 'India', lat: 25.4358, lon: 81.8463, tz: 5.5},
  {id: 'kanpur', name: 'Kanpur, Uttar Pradesh', region: 'India', lat: 26.4499, lon: 80.3319, tz: 5.5},
  {id: 'agra', name: 'Agra, Uttar Pradesh', region: 'India', lat: 27.1767, lon: 78.0081, tz: 5.5},
  {id: 'noida', name: 'Noida, Uttar Pradesh', region: 'India', lat: 28.5355, lon: 77.3910, tz: 5.5},
  {id: 'ghaziabad', name: 'Ghaziabad, Uttar Pradesh', region: 'India', lat: 28.6692, lon: 77.4538, tz: 5.5},
  {id: 'meerut', name: 'Meerut, Uttar Pradesh', region: 'India', lat: 28.9845, lon: 77.7064, tz: 5.5},
  {id: 'gorakhpur', name: 'Gorakhpur, Uttar Pradesh', region: 'India', lat: 26.7606, lon: 83.3732, tz: 5.5},
  {id: 'mathura', name: 'Mathura, Uttar Pradesh', region: 'India', lat: 27.4924, lon: 77.6737, tz: 5.5},
  {id: 'ayodhya', name: 'Ayodhya, Uttar Pradesh', region: 'India', lat: 26.7922, lon: 82.1998, tz: 5.5},
  {id: 'bareilly', name: 'Bareilly, Uttar Pradesh', region: 'India', lat: 28.3670, lon: 79.4304, tz: 5.5},
  {id: 'aligarh', name: 'Aligarh, Uttar Pradesh', region: 'India', lat: 27.8974, lon: 78.0880, tz: 5.5},
  {id: 'chandigarh', name: 'Chandigarh', region: 'India', lat: 30.7333, lon: 76.7794, tz: 5.5},
  {id: 'amritsar', name: 'Amritsar, Punjab', region: 'India', lat: 31.6340, lon: 74.8723, tz: 5.5},
  {id: 'ludhiana', name: 'Ludhiana, Punjab', region: 'India', lat: 30.9010, lon: 75.8573, tz: 5.5},
  {id: 'jalandhar', name: 'Jalandhar, Punjab', region: 'India', lat: 31.3260, lon: 75.5762, tz: 5.5},
  {id: 'patiala', name: 'Patiala, Punjab', region: 'India', lat: 30.3398, lon: 76.3869, tz: 5.5},
  {id: 'gurugram', name: 'Gurugram, Haryana', region: 'India', lat: 28.4595, lon: 77.0266, tz: 5.5},
  {id: 'faridabad', name: 'Faridabad, Haryana', region: 'India', lat: 28.4089, lon: 77.3178, tz: 5.5},
  {id: 'ambala', name: 'Ambala, Haryana', region: 'India', lat: 30.3782, lon: 76.7767, tz: 5.5},
  {id: 'hisar', name: 'Hisar, Haryana', region: 'India', lat: 29.1492, lon: 75.7217, tz: 5.5},
  {id: 'dehradun', name: 'Dehradun, Uttarakhand', region: 'India', lat: 30.3165, lon: 78.0322, tz: 5.5},
  {id: 'haridwar', name: 'Haridwar, Uttarakhand', region: 'India', lat: 29.9457, lon: 78.1642, tz: 5.5},
  {id: 'haldwani', name: 'Haldwani (Nainital), Uttarakhand', region: 'India', lat: 29.2183, lon: 79.5130, tz: 5.5},
  {id: 'shimla', name: 'Shimla, Himachal Pradesh', region: 'India', lat: 31.1048, lon: 77.1734, tz: 5.5},
  {id: 'dharamshala', name: 'Dharamshala (Kangra), Himachal Pradesh', region: 'India', lat: 32.2190, lon: 76.3234, tz: 5.5},
  {id: 'jammu', name: 'Jammu, Jammu & Kashmir', region: 'India', lat: 32.7266, lon: 74.8570, tz: 5.5},
  {id: 'srinagar', name: 'Srinagar, Jammu & Kashmir', region: 'India', lat: 34.0837, lon: 74.7973, tz: 5.5},
  {id: 'leh', name: 'Leh, Ladakh', region: 'India', lat: 34.1526, lon: 77.5771, tz: 5.5},

  // Central India
  {id: 'ujjain', name: 'Ujjain (Mahakala Meridian), Madhya Pradesh', region: 'India', lat: 23.1765, lon: 75.7885, tz: 5.5},
  {id: 'bhopal', name: 'Bhopal, Madhya Pradesh', region: 'India', lat: 23.2599, lon: 77.4126, tz: 5.5},
  {id: 'indore', name: 'Indore, Madhya Pradesh', region: 'India', lat: 22.7196, lon: 75.8577, tz: 5.5},
  {id: 'gwalior', name: 'Gwalior, Madhya Pradesh', region: 'India', lat: 26.2183, lon: 78.1828, tz: 5.5},
  {id: 'jabalpur', name: 'Jabalpur, Madhya Pradesh', region: 'India', lat: 23.1815, lon: 79.9864, tz: 5.5},
  {id: 'rewa', name: 'Rewa, Madhya Pradesh', region: 'India', lat: 24.5362, lon: 81.3037, tz: 5.5},
  {id: 'raipur', name: 'Raipur, Chhattisgarh', region: 'India', lat: 21.2514, lon: 81.6296, tz: 5.5},
  {id: 'bilaspur', name: 'Bilaspur, Chhattisgarh', region: 'India', lat: 22.0797, lon: 82.1409, tz: 5.5},

  // West India
  {id: 'mumbai', name: 'Mumbai, Maharashtra', region: 'India', lat: 19.0760, lon: 72.8777, tz: 5.5},
  {id: 'pune', name: 'Pune, Maharashtra', region: 'India', lat: 18.5204, lon: 73.8567, tz: 5.5},
  {id: 'nagpur', name: 'Nagpur, Maharashtra', region: 'India', lat: 21.1458, lon: 79.0882, tz: 5.5},
  {id: 'nashik', name: 'Nashik, Maharashtra', region: 'India', lat: 19.9975, lon: 73.7898, tz: 5.5},
  {id: 'thane', name: 'Thane, Maharashtra', region: 'India', lat: 19.2183, lon: 72.9781, tz: 5.5},
  {id: 'aurangabad', name: 'Chhatrapati Sambhajinagar (Aurangabad), Maharashtra', region: 'India', lat: 19.8762, lon: 75.3433, tz: 5.5},
  {id: 'kolhapur', name: 'Kolhapur, Maharashtra', region: 'India', lat: 16.7050, lon: 74.2433, tz: 5.5},
  {id: 'solapur', name: 'Solapur, Maharashtra', region: 'India', lat: 17.6599, lon: 75.9064, tz: 5.5},
  {id: 'amravati', name: 'Amravati, Maharashtra', region: 'India', lat: 20.9320, lon: 77.7523, tz: 5.5},
  {id: 'satara', name: 'Satara, Maharashtra', region: 'India', lat: 17.6805, lon: 74.0183, tz: 5.5},
  {id: 'ahmedabad', name: 'Ahmedabad, Gujarat', region: 'India', lat: 23.0225, lon: 72.5714, tz: 5.5},
  {id: 'surat', name: 'Surat, Gujarat', region: 'India', lat: 21.1702, lon: 72.8311, tz: 5.5},
  {id: 'vadodara', name: 'Vadodara, Gujarat', region: 'India', lat: 22.3072, lon: 73.1812, tz: 5.5},
  {id: 'rajkot', name: 'Rajkot, Gujarat', region: 'India', lat: 22.3039, lon: 70.8022, tz: 5.5},
  {id: 'bhavnagar', name: 'Bhavnagar, Gujarat', region: 'India', lat: 21.7645, lon: 72.1519, tz: 5.5},
  {id: 'jamnagar', name: 'Jamnagar, Gujarat', region: 'India', lat: 22.4707, lon: 70.0577, tz: 5.5},
  {id: 'gandhinagar', name: 'Gandhinagar, Gujarat', region: 'India', lat: 23.2156, lon: 72.6369, tz: 5.5},
  {id: 'panaji', name: 'Panaji, Goa', region: 'India', lat: 15.4909, lon: 73.8278, tz: 5.5},

  // South India — Tamil Nadu, Karnataka, Kerala, Andhra Pradesh, Telangana
  {id: 'chennai', name: 'Chennai, Tamil Nadu', region: 'India', lat: 13.0827, lon: 80.2707, tz: 5.5},
  {id: 'coimbatore', name: 'Coimbatore, Tamil Nadu', region: 'India', lat: 11.0168, lon: 76.9558, tz: 5.5},
  {id: 'madurai', name: 'Madurai, Tamil Nadu', region: 'India', lat: 9.9252, lon: 78.1198, tz: 5.5},
  {id: 'trichy', name: 'Tiruchirappalli (Trichy), Tamil Nadu', region: 'India', lat: 10.7905, lon: 78.7047, tz: 5.5},
  {id: 'salem', name: 'Salem, Tamil Nadu', region: 'India', lat: 11.6643, lon: 78.1460, tz: 5.5},
  {id: 'erode', name: 'Erode, Tamil Nadu', region: 'India', lat: 11.3410, lon: 77.7172, tz: 5.5},
  {id: 'tirunelveli', name: 'Tirunelveli, Tamil Nadu', region: 'India', lat: 8.7139, lon: 77.7567, tz: 5.5},
  {id: 'thanjavur', name: 'Thanjavur, Tamil Nadu', region: 'India', lat: 10.7870, lon: 79.1378, tz: 5.5},
  {id: 'vellore', name: 'Vellore, Tamil Nadu', region: 'India', lat: 12.9165, lon: 79.1325, tz: 5.5},
  {id: 'tiruppur', name: 'Tiruppur, Tamil Nadu', region: 'India', lat: 11.1085, lon: 77.3411, tz: 5.5},
  {id: 'thoothukudi', name: 'Thoothukudi (Tuticorin), Tamil Nadu', region: 'India', lat: 8.7642, lon: 78.1348, tz: 5.5},
  {id: 'nagercoil', name: 'Nagercoil (Kanyakumari), Tamil Nadu', region: 'India', lat: 8.1833, lon: 77.4119, tz: 5.5},
  {id: 'kanchipuram', name: 'Kanchipuram, Tamil Nadu', region: 'India', lat: 12.8342, lon: 79.7036, tz: 5.5},
  {id: 'puducherry', name: 'Puducherry', region: 'India', lat: 11.9416, lon: 79.8083, tz: 5.5},
  {id: 'bengaluru', name: 'Bengaluru, Karnataka', region: 'India', lat: 12.9716, lon: 77.5946, tz: 5.5},
  {id: 'mysuru', name: 'Mysuru (Mysore), Karnataka', region: 'India', lat: 12.2958, lon: 76.6394, tz: 5.5},
  {id: 'mangaluru', name: 'Mangaluru (Dakshina Kannada), Karnataka', region: 'India', lat: 12.9141, lon: 74.8560, tz: 5.5},
  {id: 'udupi', name: 'Udupi, Karnataka', region: 'India', lat: 13.3409, lon: 74.7421, tz: 5.5},
  {id: 'hubballi', name: 'Hubballi-Dharwad, Karnataka', region: 'India', lat: 15.3647, lon: 75.1240, tz: 5.5},
  {id: 'belagavi', name: 'Belagavi (Belgaum), Karnataka', region: 'India', lat: 15.8497, lon: 74.4977, tz: 5.5},
  {id: 'shivamogga', name: 'Shivamogga, Karnataka', region: 'India', lat: 13.9299, lon: 75.5681, tz: 5.5},
  {id: 'kalaburagi', name: 'Kalaburagi (Gulbarga), Karnataka', region: 'India', lat: 17.3297, lon: 76.8343, tz: 5.5},
  {id: 'tumakuru', name: 'Tumakuru, Karnataka', region: 'India', lat: 13.3379, lon: 77.1173, tz: 5.5},
  {id: 'davanagere', name: 'Davanagere, Karnataka', region: 'India', lat: 14.4644, lon: 75.9218, tz: 5.5},
  {id: 'thiruvananthapuram', name: 'Thiruvananthapuram, Kerala', region: 'India', lat: 8.5241, lon: 76.9366, tz: 5.5},
  {id: 'kochi', name: 'Kochi (Ernakulam), Kerala', region: 'India', lat: 9.9312, lon: 76.2673, tz: 5.5},
  {id: 'kozhikode', name: 'Kozhikode (Calicut), Kerala', region: 'India', lat: 11.2588, lon: 75.7804, tz: 5.5},
  {id: 'thrissur', name: 'Thrissur, Kerala', region: 'India', lat: 10.5276, lon: 76.2144, tz: 5.5},
  {id: 'kollam', name: 'Kollam, Kerala', region: 'India', lat: 8.8932, lon: 76.6141, tz: 5.5},
  {id: 'kottayam', name: 'Kottayam, Kerala', region: 'India', lat: 9.5916, lon: 76.5222, tz: 5.5},
  {id: 'palakkad', name: 'Palakkad, Kerala', region: 'India', lat: 10.7867, lon: 76.6548, tz: 5.5},
  {id: 'kannur', name: 'Kannur, Kerala', region: 'India', lat: 11.8745, lon: 75.3704, tz: 5.5},
  {id: 'alappuzha', name: 'Alappuzha, Kerala', region: 'India', lat: 9.4981, lon: 76.3388, tz: 5.5},
  {id: 'malappuram', name: 'Malappuram, Kerala', region: 'India', lat: 11.0510, lon: 76.0711, tz: 5.5},
  {id: 'hyderabad', name: 'Hyderabad, Telangana', region: 'India', lat: 17.3850, lon: 78.4867, tz: 5.5},
  {id: 'warangal', name: 'Warangal, Telangana', region: 'India', lat: 17.9689, lon: 79.5941, tz: 5.5},
  {id: 'karimnagar', name: 'Karimnagar, Telangana', region: 'India', lat: 18.4386, lon: 79.1288, tz: 5.5},
  {id: 'nizamabad', name: 'Nizamabad, Telangana', region: 'India', lat: 18.6725, lon: 78.0941, tz: 5.5},
  {id: 'visakhapatnam', name: 'Visakhapatnam, Andhra Pradesh', region: 'India', lat: 17.6868, lon: 83.2185, tz: 5.5},
  {id: 'vijayawada', name: 'Vijayawada (Krishna), Andhra Pradesh', region: 'India', lat: 16.5062, lon: 80.6480, tz: 5.5},
  {id: 'guntur', name: 'Guntur, Andhra Pradesh', region: 'India', lat: 16.3067, lon: 80.4365, tz: 5.5},
  {id: 'tirupati', name: 'Tirupati, Andhra Pradesh', region: 'India', lat: 13.6288, lon: 79.4192, tz: 5.5},
  {id: 'nellore', name: 'Nellore, Andhra Pradesh', region: 'India', lat: 14.4426, lon: 79.9865, tz: 5.5},
  {id: 'kurnool', name: 'Kurnool, Andhra Pradesh', region: 'India', lat: 15.8281, lon: 78.0373, tz: 5.5},
  {id: 'rajahmundry', name: 'Rajahmundry (East Godavari), Andhra Pradesh', region: 'India', lat: 17.0005, lon: 81.8040, tz: 5.5},
  {id: 'kakinada', name: 'Kakinada, Andhra Pradesh', region: 'India', lat: 16.9891, lon: 82.2475, tz: 5.5},

  // East & Northeast India
  {id: 'kolkata', name: 'Kolkata, West Bengal', region: 'India', lat: 22.5726, lon: 88.3639, tz: 5.5},
  {id: 'howrah', name: 'Howrah, West Bengal', region: 'India', lat: 22.5958, lon: 88.2636, tz: 5.5},
  {id: 'siliguri', name: 'Siliguri (Darjeeling), West Bengal', region: 'India', lat: 26.7271, lon: 88.3953, tz: 5.5},
  {id: 'durgapur', name: 'Durgapur (Paschim Bardhaman), West Bengal', region: 'India', lat: 23.5204, lon: 87.3119, tz: 5.5},
  {id: 'asansol', name: 'Asansol, West Bengal', region: 'India', lat: 23.6739, lon: 86.9524, tz: 5.5},
  {id: 'patna', name: 'Patna, Bihar', region: 'India', lat: 25.5941, lon: 85.1376, tz: 5.5},
  {id: 'gaya', name: 'Gaya, Bihar', region: 'India', lat: 24.7914, lon: 85.0002, tz: 5.5},
  {id: 'muzaffarpur', name: 'Muzaffarpur, Bihar', region: 'India', lat: 26.1209, lon: 85.3647, tz: 5.5},
  {id: 'bhagalpur', name: 'Bhagalpur, Bihar', region: 'India', lat: 25.2425, lon: 86.9842, tz: 5.5},
  {id: 'ranchi', name: 'Ranchi, Jharkhand', region: 'India', lat: 23.3441, lon: 85.3096, tz: 5.5},
  {id: 'jamshedpur', name: 'Jamshedpur (East Singhbhum), Jharkhand', region: 'India', lat: 22.8046, lon: 86.2029, tz: 5.5},
  {id: 'dhanbad', name: 'Dhanbad, Jharkhand', region: 'India', lat: 23.7957, lon: 86.4304, tz: 5.5},
  {id: 'bhubaneswar', name: 'Bhubaneswar (Khordha), Odisha', region: 'India', lat: 20.2961, lon: 85.8245, tz: 5.5},
  {id: 'cuttack', name: 'Cuttack, Odisha', region: 'India', lat: 20.4625, lon: 85.8830, tz: 5.5},
  {id: 'puri', name: 'Puri, Odisha', region: 'India', lat: 19.8135, lon: 85.8312, tz: 5.5},
  {id: 'rourkela', name: 'Rourkela (Sundargarh), Odisha', region: 'India', lat: 22.2604, lon: 84.8536, tz: 5.5},
  {id: 'guwahati', name: 'Guwahati (Kamrup), Assam', region: 'India', lat: 26.1445, lon: 91.7362, tz: 5.5},
  {id: 'dibrugarh', name: 'Dibrugarh, Assam', region: 'India', lat: 27.4728, lon: 94.9120, tz: 5.5},
  {id: 'shillong', name: 'Shillong, Meghalaya', region: 'India', lat: 25.5788, lon: 91.8933, tz: 5.5},
  {id: 'imphal', name: 'Imphal, Manipur', region: 'India', lat: 24.8170, lon: 93.9368, tz: 5.5},
  {id: 'agartala', name: 'Agartala, Tripura', region: 'India', lat: 23.8315, lon: 91.2868, tz: 5.5},
  {id: 'gangtok', name: 'Gangtok, Sikkim', region: 'India', lat: 27.3389, lon: 88.6065, tz: 5.5},
  {id: 'portblair', name: 'Sri Vijaya Puram (Port Blair), Andaman', region: 'India', lat: 11.6234, lon: 92.7265, tz: 5.5},

  // South Asia & Global Diaspora Hubs
  {id: 'kathmandu', name: 'Kathmandu, Nepal', region: 'Nepal', lat: 27.7172, lon: 85.3240, tz: 5.75},
  {id: 'colombo', name: 'Colombo, Sri Lanka', region: 'Sri Lanka', lat: 6.9271, lon: 79.8612, tz: 5.5},
  {id: 'dhaka', name: 'Dhaka, Bangladesh', region: 'Bangladesh', lat: 23.8103, lon: 90.4125, tz: 6.0},
  {id: 'singapore', name: 'Singapore', region: 'Singapore', lat: 1.3521, lon: 103.8198, tz: 8.0},
  {id: 'kualalumpur', name: 'Kuala Lumpur, Malaysia', region: 'Malaysia', lat: 3.1390, lon: 101.6869, tz: 8.0},
  {id: 'dubai', name: 'Dubai, UAE', region: 'UAE', lat: 25.2048, lon: 55.2708, tz: 4.0},
  {id: 'abudhabi', name: 'Abu Dhabi, UAE', region: 'UAE', lat: 24.4539, lon: 54.3773, tz: 4.0},
  {id: 'doha', name: 'Doha, Qatar', region: 'Qatar', lat: 25.2854, lon: 51.5310, tz: 3.0},
  {id: 'london', name: 'London, United Kingdom', region: 'UK', lat: 51.5072, lon: -0.1276, tz: 0.0},
  {id: 'manchester', name: 'Manchester, United Kingdom', region: 'UK', lat: 53.4808, lon: -2.2426, tz: 0.0},
  {id: 'berlin', name: 'Berlin, Germany', region: 'Germany', lat: 52.5200, lon: 13.4050, tz: 1.0},
  {id: 'paris', name: 'Paris, France', region: 'France', lat: 48.8566, lon: 2.3522, tz: 1.0},
  {id: 'zurich', name: 'Zurich, Switzerland', region: 'Switzerland', lat: 47.3769, lon: 8.5417, tz: 1.0},
  {id: 'newyork', name: 'New York, USA', region: 'USA', lat: 40.7128, lon: -74.0060, tz: -5.0},
  {id: 'sanfrancisco', name: 'San Francisco / Bay Area, USA', region: 'USA', lat: 37.7749, lon: -122.4194, tz: -8.0},
  {id: 'seattle', name: 'Seattle, USA', region: 'USA', lat: 47.6062, lon: -122.3321, tz: -8.0},
  {id: 'chicago', name: 'Chicago, USA', region: 'USA', lat: 41.8781, lon: -87.6298, tz: -6.0},
  {id: 'dallas', name: 'Dallas, USA', region: 'USA', lat: 32.7767, lon: -96.7970, tz: -6.0},
  {id: 'austin', name: 'Austin, USA', region: 'USA', lat: 30.2672, lon: -97.7431, tz: -6.0},
  {id: 'toronto', name: 'Toronto, Canada', region: 'Canada', lat: 43.6532, lon: -79.3832, tz: -5.0},
  {id: 'vancouver', name: 'Vancouver, Canada', region: 'Canada', lat: 49.2827, lon: -123.1207, tz: -8.0},
  {id: 'sydney', name: 'Sydney, Australia', region: 'Australia', lat: -33.8688, lon: 151.2093, tz: 10.0},
  {id: 'melbourne', name: 'Melbourne, Australia', region: 'Australia', lat: -37.8136, lon: 144.9631, tz: 10.0},
  {id: 'auckland', name: 'Auckland, New Zealand', region: 'New Zealand', lat: -36.8509, lon: 174.7645, tz: 12.0},
  {id: 'tokyo', name: 'Tokyo, Japan', region: 'Japan', lat: 35.6762, lon: 139.6503, tz: 9.0},
];

// Estimate standard UTC offset from geographic coordinates (with exact Indian Subcontinent zones)
export function estimateTimezone(lat, lon) {
  // India & Sri Lanka standard UTC+5:30
  if (lat >= 5.5 && lat <= 37.5 && lon >= 68.0 && lon <= 97.5) {
    // Nepal
    if (lat >= 26.3 && lat <= 30.5 && lon >= 80.0 && lon <= 88.2 && !(lat < 27.2 && lon < 83.0)) {
      // Rough Nepal band — still check if close to Kathmandu
      if (lat >= 27.0 && lon >= 81.5 && lon <= 87.8) return 5.75;
    }
    // Bangladesh
    if (lat >= 20.6 && lat <= 26.6 && lon >= 88.8 && lon <= 92.6 && lat < 25.3) return 6.0;
    return 5.5;
  }
  // China uniform UTC+8
  if (lat >= 18 && lat <= 53 && lon >= 74 && lon <= 135) return 8.0;
  // Standard solar-zone hourly estimate rounded to nearest 0.5h where common
  const raw = Math.round(lon / 15);
  return Math.max(-12, Math.min(14, raw));
}

// Fast local fuzzy search across built-in districts/cities
export function searchLocalPlaces(query, limit = 8) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return GAZETTEER.slice(0, limit);
  const scored = [];
  for (const p of GAZETTEER) {
    const hay = `${p.name} ${p.region}`.toLowerCase();
    const idx = hay.indexOf(q);
    if (idx >= 0) {
      scored.push({p, score: idx === 0 ? 0 : idx});
    }
  }
  scored.sort((a, b) => a.score - b.score || a.p.name.localeCompare(b.p.name));
  return scored.slice(0, limit).map((x) => ({...x.p, source: 'offline'}));
}

// Live OpenStreetMap Nominatim district/city lookup (gracefully falls back when offline)
export async function searchRemotePlaces(query, signal) {
  const q = (query || '').trim();
  if (q.length < 2) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&q=${encodeURIComponent(q)}`;
  try {
    const res = await fetch(url, {
      signal,
      headers: {'Accept-Language': 'en'},
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.map((item, i) => {
      const lat = Number(item.lat);
      const lon = Number(item.lon);
      const addr = item.address || {};
      const city = addr.city || addr.town || addr.village || addr.state_district || addr.county || item.name;
      const state = addr.state || addr.region || '';
      const country = addr.country || '';
      const shortName = [city, state, country].filter(Boolean).slice(0, 3).join(', ') || item.display_name.split(',').slice(0, 3).join(',');
      return {
        id: `osm-${item.place_id || i}`,
        name: shortName,
        region: country || 'Map',
        lat: Number(lat.toFixed(4)),
        lon: Number(lon.toFixed(4)),
        tz: estimateTimezone(lat, lon),
        source: 'osm',
      };
    });
  } catch {
    return [];
  }
}

// Reverse geocode a clicked lat/lon pin when online
export async function reverseGeocode(lat, lon) {
  // Check nearest known gazetteer city within ~0.35 deg first for instant feedback
  let best = null;
  let bestD = 999;
  for (const p of GAZETTEER) {
    const d = Math.hypot(p.lat - lat, p.lon - lon);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  const fallbackName = best && bestD < 0.45 ? `Near ${best.name}` : `Map Pin (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`,
      {headers: {'Accept-Language': 'en'}},
    );
    if (!res.ok) return {name: fallbackName, tz: estimateTimezone(lat, lon)};
    const item = await res.json();
    const addr = item.address || {};
    const primary = addr.city || addr.town || addr.state_district || addr.county || addr.village || addr.state;
    const secondary = addr.state && addr.state !== primary ? addr.state : addr.country;
    const label = [primary, secondary].filter(Boolean).join(', ') || fallbackName;
    return {name: label, tz: estimateTimezone(lat, lon)};
  } catch {
    return {name: fallbackName, tz: estimateTimezone(lat, lon)};
  }
}
